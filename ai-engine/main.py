from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from time import perf_counter
from sklearn.ensemble import IsolationForest
import numpy as np

app = FastAPI(title="QORIQ Sentinel Intelligence")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ActivityData(BaseModel):
    intervals: list[float]

@app.get("/")
def health():
    return {"service": "QORIQ Sentinel", "status": "operational"}

@app.post("/analyze")
def analyze(data: ActivityData):
    values = np.array(data.intervals, dtype=float)

    if len(values) < 5:
        return {"status": "insufficient_data"}

    if not np.isfinite(values).all() or (values < 0).any():
        return {"status": "invalid_data"}

    model = IsolationForest(contamination="auto", random_state=42)
    predictions = model.fit_predict(values.reshape(-1, 1))

    return {
        "status": "analysis_complete",
        "model": "IsolationForest",
        "mean_interval": round(float(np.mean(values)), 2),
        "anomaly_count": int(np.sum(predictions == -1)),
        "warning": "Anomalies are not proof of death."
    }

# QORIQ_PERCEPT_ROUTES
from fastapi import UploadFile, File, Form, HTTPException
import cv2
import numpy as np
from ultralytics import YOLOWorld

_percept_model = None

# Open-vocabulary labels: prompts guide the model toward objects relevant to PERCEPT.
PERCEPT_PROMPTS = [
    "person",
    "book",
    "eyeglasses case",
    "glasses case",
    "spectacle case",
    "eyeglasses",
    "spectacles",
    "reading glasses",
    "sunglasses",
    "mobile phone",
    "laptop",
    "computer mouse",
    "keyboard",
    "water bottle",
    "cup",
    "wallet",
    "keys",
    "handbag",
    "remote control",
    "watch",
    "pen",
    "notebook",
    "chair",
    "table",
]

RELATED_CONCEPTS = {
    "laptop": ["Computing", "Processor", "Software", "Operating system", "Keyboard", "Networking"],
    "mobile phone": ["Mobile computing", "Applications", "Connectivity", "Camera", "Battery"],
    "keyboard": ["Computer input", "Typing", "Computing", "Productivity"],
    "computer mouse": ["Computer input", "Cursor control", "Computing", "Productivity"],
    "book": ["Knowledge", "Education", "Reading", "Research"],
    "notebook": ["Writing", "Notes", "Education", "Organization"],
    "eyeglasses case": ["Eyewear", "Optical accessories", "Personal storage"],
    "glasses case": ["Eyewear", "Optical accessories", "Personal storage"],
    "spectacle case": ["Eyewear", "Optical accessories", "Personal storage"],
    "eyeglasses": ["Vision", "Optical lenses", "Eyewear"],
    "spectacles": ["Vision", "Optical lenses", "Eyewear"],
    "reading glasses": ["Vision", "Reading", "Optical lenses"],
    "sunglasses": ["Eye protection", "Eyewear", "UV protection"],
    "water bottle": ["Container", "Hydration", "Liquid storage"],
    "cup": ["Drinkware", "Beverages", "Dining"],
    "wallet": ["Personal accessories", "Storage", "Everyday carry"],
    "keys": ["Access", "Security", "Everyday carry"],
    "handbag": ["Personal accessories", "Storage", "Everyday carry"],
    "remote control": ["Electronics", "Input device", "Home entertainment"],
    "watch": ["Timekeeping", "Wearable devices", "Accessories"],
    "pen": ["Writing", "Stationery", "Office supplies"],
    "person": ["Human presence", "Activity", "Scene context"],
    "chair": ["Furniture", "Seating", "Workspace"],
    "table": ["Furniture", "Workspace", "Surface"],
}

def get_percept_model():
    global _percept_model
    if _percept_model is None:
        _percept_model = YOLOWorld("yolov8s-worldv2.pt")
    # Set the custom vocabulary on each request so the intended labels are explicit.
    _percept_model.set_classes(PERCEPT_PROMPTS)
    return _percept_model

@app.get("/vision/health")
def percept_health():
    return {
        "service": "QORIQ PERCEPT",
        "status": "operational",
        "detection_model": "YOLO-World open-vocabulary"
    }

@app.post("/vision/analyze")
async def percept_analyze(file: UploadFile = File(...), prompts: str | None = Form(default=None)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Upload an image file.")

    raw = await file.read()
    if not raw or len(raw) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image must be under 8 MB.")

    image_array = np.frombuffer(raw, np.uint8)
    frame = cv2.imdecode(image_array, cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(status_code=400, detail="Image could not be decoded.")

    requested_prompts = [
        item.strip().lower()[:48]
        for item in (prompts or "").split(",")
        if item.strip()
    ]
    # A bounded custom vocabulary keeps requests predictable and avoids empty classes.
    active_prompts = list(dict.fromkeys(requested_prompts))[:30] or PERCEPT_PROMPTS

    try:
        model = get_percept_model()
        model.set_classes(active_prompts)
        started = perf_counter()
        prediction = model.predict(
            frame, imgsz=640, conf=0.25, iou=0.45, max_det=60, verbose=False
        )[0]
        inference_ms = round((perf_counter() - started) * 1000, 1)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Open-vocabulary vision model unavailable: {str(exc)[:180]}"
        )

    objects = []
    concepts = set()

    if prediction.boxes is not None:
        for box in prediction.boxes:
            class_id = int(box.cls[0])
            label = str(prediction.names[class_id])
            confidence = round(float(box.conf[0]), 4)
            coordinates = [round(float(v), 1) for v in box.xyxy[0].tolist()]

            objects.append({
                "label": label,
                "confidence": confidence,
                "box": coordinates
            })
            concepts.update(
                RELATED_CONCEPTS.get(label.lower(), ["Visual object", "Scene context"])
            )

    # Spatial relations are geometric image observations, not semantic claims.
    relationships = []
    image_diagonal = max(1.0, float((frame.shape[1] ** 2 + frame.shape[0] ** 2) ** 0.5))
    for left_index in range(len(objects)):
        for right_index in range(left_index + 1, len(objects)):
            left = objects[left_index]
            right = objects[right_index]
            ax1, ay1, ax2, ay2 = left["box"]
            bx1, by1, bx2, by2 = right["box"]
            acx, acy = (ax1 + ax2) / 2, (ay1 + ay2) / 2
            bcx, bcy = (bx1 + bx2) / 2, (by1 + by2) / 2
            distance = (((acx - bcx) ** 2 + (acy - bcy) ** 2) ** 0.5) / image_diagonal
            ix = max(0.0, min(ax2, bx2) - max(ax1, bx1))
            iy = max(0.0, min(ay2, by2) - max(ay1, by1))
            intersection = ix * iy
            area_a = max(0.0, ax2 - ax1) * max(0.0, ay2 - ay1)
            area_b = max(0.0, bx2 - bx1) * max(0.0, by2 - by1)
            union = max(1.0, area_a + area_b - intersection)
            iou = intersection / union
            if iou > 0.02 or distance < 0.28:
                relation = "overlapping" if iou > 0.02 else "nearby in image"
                relationships.append({
                    "source_index": left_index,
                    "target_index": right_index,
                    "source_label": left["label"],
                    "target_label": right["label"],
                    "relation": relation,
                    "normalized_distance": round(distance, 4),
                    "intersection_over_union": round(iou, 4)
                })

    # Coarse image-region grouping is a spatial aid, not scene understanding.
    scene_groups = {"upper": [], "lower": [], "left": [], "right": []}
    for index, obj in enumerate(objects):
        x1, y1, x2, y2 = obj["box"]
        cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
        scene_groups["upper" if cy < frame.shape[0] / 2 else "lower"].append(index)
        scene_groups["left" if cx < frame.shape[1] / 2 else "right"].append(index)

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    face_detector = cv2.CascadeClassifier(cascade_path)
    faces = face_detector.detectMultiScale(
        gray, scaleFactor=1.1, minNeighbors=5, minSize=(35, 35)
    )

    return {
        "success": True,
        "engine": "YOLO-World open-vocabulary + OpenCV Haar Cascade",
        "detection_mode": "open_vocabulary",
        "prompt_classes": active_prompts,
        "inference_ms": inference_ms,
        "confidence_summary": {
            "mean": round(float(np.mean([item["confidence"] for item in objects])), 4) if objects else None,
            "minimum": round(float(min(item["confidence"] for item in objects)), 4) if objects else None,
            "maximum": round(float(max(item["confidence"] for item in objects)), 4) if objects else None
        },
        "relationships": relationships,
        "scene_groups": scene_groups,
        "image": {"width": int(frame.shape[1]), "height": int(frame.shape[0])},
        "object_count": len(objects),
        "objects": objects,
        "face_count": len(faces),
        "faces": [
            {"x": int(x), "y": int(y), "width": int(w), "height": int(h)}
            for x, y, w, h in faces
        ],
        "related_concepts": sorted(concepts),
        "notice": (
            "Open-vocabulary detections are model predictions and may be incorrect. "
            "Check the image and confidence before relying on a label. Spatial relationships "
            "describe bounding-box overlap or proximity only, not real-world interaction. "
            "Scene groups are coarse image regions. Face detection only; no identity recognition "
            "or biometric storage. Related concepts are curated associations, not detected objects."
        )
    }

# ================= QORIQ AI LAB =================
import io as _qoriq_io
import pandas as _qoriq_pd
import numpy as _qoriq_np
from pydantic import BaseModel as _QORIQBaseModel
from sklearn.compose import ColumnTransformer as _QORIQColumnTransformer
from sklearn.pipeline import Pipeline as _QORIQPipeline
from sklearn.impute import SimpleImputer as _QORIQImputer
from sklearn.preprocessing import OneHotEncoder as _QORIQEncoder
from sklearn.model_selection import train_test_split as _qoriq_split
from sklearn.ensemble import (
    RandomForestClassifier as _QORIQRFC,
    ExtraTreesClassifier as _QORIQETC,
    RandomForestRegressor as _QORIQRFR,
    ExtraTreesRegressor as _QORIQETR
)
from sklearn.linear_model import LogisticRegression as _QORIQLR
from sklearn.metrics import (
    accuracy_score as _qoriq_accuracy,
    precision_score as _qoriq_precision,
    recall_score as _qoriq_recall,
    f1_score as _qoriq_f1,
    confusion_matrix as _qoriq_cm,
    mean_absolute_error as _qoriq_mae,
    mean_squared_error as _qoriq_mse,
    r2_score as _qoriq_r2
)
from sklearn.inspection import permutation_importance as _qoriq_permutation

class QORIQAILabRequest(_QORIQBaseModel):
    csv_text: str
    target: str
    task: str = "auto"

class QORIQAILabProfileRequest(_QORIQBaseModel):
    csv_text: str

def _qoriq_read_csv(csv_text):
    if not csv_text or len(csv_text.encode("utf-8")) > 5_000_000:
        raise HTTPException(status_code=400, detail="CSV is empty or exceeds 5 MB.")
    try:
        df = _qoriq_pd.read_csv(_qoriq_io.StringIO(csv_text))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read CSV: {str(exc)[:180]}")
    if df.empty or len(df.columns) < 2:
        raise HTTPException(status_code=400, detail="Dataset needs at least two columns and some rows.")
    if len(df) > 20000 or len(df.columns) > 60:
        raise HTTPException(status_code=400, detail="Limit datasets to 20,000 rows and 60 columns.")
    df.columns = [str(c).strip() for c in df.columns]
    if len(set(df.columns)) != len(df.columns):
        raise HTTPException(status_code=400, detail="Column names must be unique.")
    return df

@app.get("/ai-lab/health")
def qoriq_ai_lab_health():
    return {"service": "QORIQ AI LAB", "status": "operational"}

@app.post("/ai-lab/profile")
def qoriq_ai_lab_profile(payload: QORIQAILabProfileRequest):
    df = _qoriq_read_csv(payload.csv_text)
    preview = df.head(8).replace({_qoriq_np.nan: None}).to_dict(orient="records")
    columns = []
    for name in df.columns:
        series = df[name]
        columns.append({
            "name": str(name),
            "dtype": str(series.dtype),
            "missing": int(series.isna().sum()),
            "unique": int(series.nunique(dropna=True))
        })
    numeric = df.select_dtypes(include="number")
    stats = {}
    for name in numeric.columns[:20]:
        s = numeric[name]
        stats[str(name)] = {
            "mean": None if _qoriq_pd.isna(s.mean()) else round(float(s.mean()), 4),
            "min": None if _qoriq_pd.isna(s.min()) else round(float(s.min()), 4),
            "max": None if _qoriq_pd.isna(s.max()) else round(float(s.max()), 4)
        }
    return {
        "rows": int(len(df)),
        "columns_count": int(len(df.columns)),
        "duplicate_rows": int(df.duplicated().sum()),
        "columns": columns,
        "preview": preview,
        "numeric_summary": stats
    }

@app.post("/ai-lab/train")
def qoriq_ai_lab_train(payload: QORIQAILabRequest):
    df = _qoriq_read_csv(payload.csv_text)
    if payload.target not in df.columns:
        raise HTTPException(status_code=400, detail="Selected target column was not found.")

    df = df.dropna(subset=[payload.target]).copy()
    if len(df) < 20:
        raise HTTPException(status_code=400, detail="At least 20 rows with a target value are required.")

    y = df[payload.target]
    X = df.drop(columns=[payload.target])
    X = X.dropna(axis=1, how="all")
    if X.empty:
        raise HTTPException(status_code=400, detail="No usable feature columns remain.")

    if payload.task not in ("auto", "classification", "regression"):
        raise HTTPException(status_code=400, detail="Task must be auto, classification, or regression.")

    inferred = "classification" if (
        str(y.dtype) in ("object", "category", "bool") or y.nunique() <= 20
    ) else "regression"
    task = inferred if payload.task == "auto" else payload.task

    if task == "classification":
        if y.nunique() < 2:
            raise HTTPException(status_code=400, detail="Classification requires at least two target classes.")
        if y.nunique() > 50:
            raise HTTPException(status_code=400, detail="Classification is limited to 50 target classes.")
        y = y.astype(str)
    else:
        y = _qoriq_pd.to_numeric(y, errors="coerce")
        valid = y.notna()
        X, y = X.loc[valid], y.loc[valid]
        if len(y) < 20:
            raise HTTPException(status_code=400, detail="Regression requires at least 20 numeric target rows.")

    numeric_cols = X.select_dtypes(include=["number"]).columns.tolist()
    categorical_cols = [c for c in X.columns if c not in numeric_cols]

    transformers = []
    if numeric_cols:
        transformers.append(("numeric", _QORIQImputer(strategy="median"), numeric_cols))
    if categorical_cols:
        transformers.append(("categorical", _QORIQPipeline([
            ("imputer", _QORIQImputer(strategy="most_frequent")),
            ("encode", _QORIQEncoder(handle_unknown="ignore"))
        ]), categorical_cols))
    preprocessor = _QORIQColumnTransformer(transformers)

    stratify = None
    if task == "classification":
        counts = y.value_counts()
        if len(counts) > 1 and counts.min() >= 2:
            stratify = y

    try:
        X_train, X_test, y_train, y_test = _qoriq_split(
            X, y, test_size=0.2, random_state=42, stratify=stratify
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not split dataset: {str(exc)[:150]}")

    if task == "classification":
        candidates = [
            ("Random Forest", _QORIQRFC(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1, class_weight="balanced")),
            ("Extra Trees", _QORIQETC(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1, class_weight="balanced")),
            ("Logistic Regression", _QORIQLR(max_iter=500))
        ]
    else:
        candidates = [
            ("Random Forest", _QORIQRFR(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1)),
            ("Extra Trees", _QORIQETR(n_estimators=100, max_depth=12, random_state=42, n_jobs=-1))
        ]

    results = []
    fitted = []
    for name, estimator in candidates:
        pipeline = _QORIQPipeline([
            ("preprocess", preprocessor),
            ("model", estimator)
        ])
        try:
            pipeline.fit(X_train, y_train)
            prediction = pipeline.predict(X_test)
            if task == "classification":
                metrics = {
                    "accuracy": round(float(_qoriq_accuracy(y_test, prediction)), 4),
                    "precision_macro": round(float(_qoriq_precision(y_test, prediction, average="macro", zero_division=0)), 4),
                    "recall_macro": round(float(_qoriq_recall(y_test, prediction, average="macro", zero_division=0)), 4),
                    "f1_macro": round(float(_qoriq_f1(y_test, prediction, average="macro", zero_division=0)), 4)
                }
            else:
                mse = float(_qoriq_mse(y_test, prediction))
                metrics = {
                    "mae": round(float(_qoriq_mae(y_test, prediction)), 4),
                    "rmse": round(float(_qoriq_np.sqrt(mse)), 4),
                    "r2": round(float(_qoriq_r2(y_test, prediction)), 4)
                }
            results.append({"model": name, "metrics": metrics})
            fitted.append((name, pipeline, metrics))
        except Exception as exc:
            results.append({"model": name, "error": str(exc)[:160]})

    if not fitted:
        raise HTTPException(status_code=400, detail="All candidate models failed. Check the target and dataset.")

    primary_metric = "f1_macro" if task == "classification" else "r2"
    best = max(
        fitted,
        key=lambda item: item[2].get(primary_metric, float("-inf"))
    )

    importance = []
    try:
        sample_size = min(len(X_test), 500)
        sample_x = X_test.iloc[:sample_size]
        sample_y = y_test.iloc[:sample_size]
        perm = _qoriq_permutation(
            best[1], sample_x, sample_y, n_repeats=3,
            random_state=42, scoring="f1_macro" if task == "classification" else "r2"
        )
        importance = [
            {"feature": str(X.columns[i]), "importance": round(float(value), 5)}
            for i, value in enumerate(perm.importances_mean)
        ]
        importance.sort(key=lambda item: item["importance"], reverse=True)
        importance = importance[:12]
    except Exception:
        importance = []

    confusion = None
    if task == "classification":
        try:
            prediction = best[1].predict(X_test)
            labels = sorted(_qoriq_pd.Series(y).unique().tolist())
            if len(labels) <= 20:
                confusion = {
                    "labels": labels,
                    "matrix": _qoriq_cm(y_test, prediction, labels=labels).tolist()
                }
        except Exception:
            pass

    return {
        "task": task,
        "target": payload.target,
        "rows_used": int(len(X)),
        "features_used": int(len(X.columns)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "best_model": best[0],
        "models": results,
        "feature_importance": importance,
        "confusion_matrix": confusion,
        "notice": "Metrics use a held-out test split. Results depend on dataset quality and are not a guarantee of real-world performance."
    }
# ================= END QORIQ AI LAB =================


# ================= QORIQ AI LAB ROUTES =================
import io as _qoriq_io
import pandas as _qoriq_pd
from pydantic import BaseModel as _QBaseModel
from sklearn.model_selection import train_test_split as _qoriq_split
from sklearn.compose import ColumnTransformer as _qoriq_CT
from sklearn.preprocessing import OneHotEncoder as _qoriq_OHE, StandardScaler as _qoriq_SS
from sklearn.impute import SimpleImputer as _qoriq_Imputer
from sklearn.pipeline import Pipeline as _qoriq_Pipeline
from sklearn.ensemble import RandomForestClassifier as _qoriq_RFC
from sklearn.ensemble import ExtraTreesClassifier as _qoriq_ETC
from sklearn.ensemble import RandomForestRegressor as _qoriq_RFR
from sklearn.ensemble import ExtraTreesRegressor as _qoriq_ETR
from sklearn.linear_model import LogisticRegression as _qoriq_LR
from sklearn.metrics import accuracy_score as _qoriq_acc
from sklearn.metrics import precision_score as _qoriq_prec
from sklearn.metrics import recall_score as _qoriq_rec
from sklearn.metrics import f1_score as _qoriq_f1
from sklearn.metrics import mean_absolute_error as _qoriq_mae
from sklearn.metrics import mean_squared_error as _qoriq_mse
from sklearn.metrics import r2_score as _qoriq_r2
from sklearn.metrics import confusion_matrix as _qoriq_cm
from sklearn.inspection import permutation_importance as _qoriq_pi
from fastapi import HTTPException as _QHTTPException

class QORIQAILabProfileRequest(_QBaseModel):
    csv_text: str

class QORIQAILabTrainRequest(_QBaseModel):
    csv_text: str
    target: str
    task: str = "auto"

def _qoriq_read_csv(csv_text):
    if not csv_text or len(csv_text.encode("utf-8")) > 5 * 1024 * 1024:
        raise _QHTTPException(400, "CSV is empty or exceeds 5 MB.")
    try:
        df = _qoriq_pd.read_csv(_qoriq_io.StringIO(csv_text))
    except Exception as exc:
        raise _QHTTPException(400, "Could not read CSV: " + str(exc))
    if len(df) < 5 or len(df.columns) < 2:
        raise _QHTTPException(400, "Dataset needs at least 5 rows and 2 columns.")
    if len(df) > 20000 or len(df.columns) > 60:
        raise _QHTTPException(400, "Maximum supported dataset: 20,000 rows and 60 columns.")
    if df.columns.duplicated().any():
        raise _QHTTPException(400, "CSV contains duplicate column names.")
    return df

@app.get("/ai-lab/health")
def qoriq_ai_lab_health():
    return {"service":"QORIQ AI LAB","status":"operational","capabilities":["profiling","classification","regression","model-comparison","permutation-importance"]}

@app.post("/ai-lab/profile")
def qoriq_ai_lab_profile(req: QORIQAILabProfileRequest):
    df = _qoriq_read_csv(req.csv_text)
    columns = []
    for col in df.columns:
        s = df[col]
        columns.append({
            "name":str(col),
            "dtype":str(s.dtype),
            "missing":int(s.isna().sum()),
            "unique":int(s.nunique()),
            "numeric":bool(_qoriq_pd.api.types.is_numeric_dtype(s))
        })
    numeric = df.select_dtypes(include="number")
    return {
        "rows":int(len(df)),
        "columns":int(len(df.columns)),
        "duplicate_rows":int(df.duplicated().sum()),
        "missing_cells":int(df.isna().sum().sum()),
        "column_details":columns,
        "numeric_summary":numeric.describe().replace({_qoriq_np.nan:None}).to_dict() if len(numeric.columns) else {},
        "preview":df.head(8).astype(object).where(df.head(8).notna(),None).values.tolist(),
        "labels":[str(c) for c in df.columns],
        "notice":"Dataset profiling completed locally. Review missing values, leakage and data quality before training."
    }

@app.post("/ai-lab/train")
def qoriq_ai_lab_train(req: QORIQAILabTrainRequest):
    df = _qoriq_read_csv(req.csv_text)
    if req.target not in df.columns:
        raise _QHTTPException(400, "Selected target column does not exist.")
    if df[req.target].nunique() < 2:
        raise _QHTTPException(400, "Target must contain at least two distinct values.")

    df = df.dropna(subset=[req.target]).copy()
    y = df.pop(req.target)
    X = df
    if X.empty:
        raise _QHTTPException(400, "No feature columns remain.")

    task = req.task.lower()
    if task == "auto":
        task = "classification" if (not _qoriq_pd.api.types.is_numeric_dtype(y) or y.nunique() <= 20) else "regression"
    if task not in ("classification","regression"):
        raise _QHTTPException(400, "Task must be classification or regression.")

    if task == "classification":
        y = y.astype(str)
        if y.nunique() > 30:
            raise _QHTTPException(400, "Classification target has too many classes.")
        stratify = y if y.value_counts().min() >= 2 else None
    else:
        y = _qoriq_pd.to_numeric(y, errors="coerce")
        valid = y.notna()
        X, y = X.loc[valid], y.loc[valid]
        stratify = None

    if len(X) < 10:
        raise _QHTTPException(400, "At least 10 valid rows are needed for training.")

    numeric_cols = X.select_dtypes(include="number").columns.tolist()
    categorical_cols = [c for c in X.columns if c not in numeric_cols]

    transformers = []
    if numeric_cols:
        transformers.append(("numeric",_qoriq_Pipeline([
            ("imputer",_qoriq_Imputer(strategy="median")),
            ("scale",_qoriq_SS())
        ]),numeric_cols))
    if categorical_cols:
        transformers.append(("categorical",_qoriq_Pipeline([
            ("imputer",_qoriq_Imputer(strategy="most_frequent")),
            ("encode",_qoriq_OHE(handle_unknown="ignore"))
        ]),categorical_cols))
    preprocess = _qoriq_CT(transformers)

    try:
        X_train, X_test, y_train, y_test = _qoriq_split(
            X,y,test_size=0.25,random_state=42,stratify=stratify
        )
    except Exception as exc:
        raise _QHTTPException(400, "Could not create train/test split: " + str(exc))

    if task == "classification":
        candidates = [
            ("Random Forest",_qoriq_RFC(n_estimators=120,random_state=42,class_weight="balanced")),
            ("Extra Trees",_qoriq_ETC(n_estimators=120,random_state=42,class_weight="balanced")),
            ("Logistic Regression",_qoriq_LR(max_iter=1000))
        ]
    else:
        candidates = [
            ("Random Forest",_qoriq_RFR(n_estimators=120,random_state=42)),
            ("Extra Trees",_qoriq_ETR(n_estimators=120,random_state=42))
        ]

    results = []
    fitted = []
    for name, estimator in candidates:
        try:
            pipe = _qoriq_Pipeline([("preprocess",preprocess),("model",estimator)])
            pipe.fit(X_train,y_train)
            pred = pipe.predict(X_test)
            if task == "classification":
                metrics = {
                    "accuracy":round(float(_qoriq_acc(y_test,pred)),4),
                    "precision":round(float(_qoriq_prec(y_test,pred,average="weighted",zero_division=0)),4),
                    "recall":round(float(_qoriq_rec(y_test,pred,average="weighted",zero_division=0)),4),
                    "f1":round(float(_qoriq_f1(y_test,pred,average="weighted",zero_division=0)),4)
                }
            else:
                metrics = {
                    "mae":round(float(_qoriq_mae(y_test,pred)),4),
                    "rmse":round(float(_qoriq_np.sqrt(_qoriq_mse(y_test,pred))),4),
                    "r2":round(float(_qoriq_r2(y_test,pred)),4)
                }
            results.append({"model":name,"metrics":metrics})
            fitted.append((name,pipe))
        except Exception as exc:
            results.append({"model":name,"error":str(exc)})

    if not fitted:
        raise _QHTTPException(400,"All candidate models failed. Check the dataset.")

    best_name, best_pipe = max(
        fitted,
        key=lambda item: item[1].score(X_test,y_test) if task=="classification" else -_qoriq_mse(y_test,item[1].predict(X_test))
    )
    best_pred = best_pipe.predict(X_test)
    importance = []
    try:
        pi = _qoriq_pi(best_pipe,X_test,y_test,n_repeats=3,random_state=42)
        importance = sorted(
            [{"feature":str(col),"importance":round(float(score),5)}
             for col,score in zip(X.columns,pi.importances_mean)],
            key=lambda z:z["importance"],reverse=True
        )[:20]
    except Exception:
        pass

    confusion = _qoriq_cm(y_test,best_pred).tolist() if task=="classification" else []
    return {
        "task":task,
        "target":req.target,
        "rows_used":int(len(X)),
        "train_rows":int(len(X_train)),
        "test_rows":int(len(X_test)),
        "models":results,
        "best_model":best_name,
        "feature_importance":importance,
        "confusion_matrix":confusion,
        "labels":[str(x) for x in sorted(_qoriq_pd.Series(y).unique())] if task=="classification" else [],
        "notice":"Models were evaluated on a held-out test split. This small demonstration workflow is not production validation. Check class balance, leakage and data quality independently."
    }

# ================ QORIQ AI LAB ADVANCED SERVICES ================
import os as _qoriq_os
import json as _qoriq_json
import uuid as _qoriq_uuid
import joblib as _qoriq_joblib
from pathlib import Path as _qoriq_Path
from datetime import datetime as _qoriq_datetime
from pydantic import BaseModel as _QORIQBaseModel
from fastapi import HTTPException as _QORIQHTTPException
from sklearn.model_selection import train_test_split as _qoriq_split
from sklearn.compose import ColumnTransformer as _qoriq_CT
from sklearn.pipeline import Pipeline as _qoriq_Pipeline
from sklearn.preprocessing import OneHotEncoder as _qoriq_OHE, StandardScaler as _qoriq_Scaler
from sklearn.impute import SimpleImputer as _qoriq_Imputer
from sklearn.ensemble import RandomForestClassifier as _qoriq_RFC, ExtraTreesClassifier as _qoriq_ETC
from sklearn.ensemble import RandomForestRegressor as _qoriq_RFR, ExtraTreesRegressor as _qoriq_ETR
from sklearn.linear_model import LogisticRegression as _qoriq_LR, Ridge as _qoriq_Ridge
from sklearn.metrics import accuracy_score as _qoriq_acc, f1_score as _qoriq_f1
from sklearn.metrics import mean_absolute_error as _qoriq_mae, mean_squared_error as _qoriq_mse, r2_score as _qoriq_r2

_QORIQ_STORE = _qoriq_Path(__file__).resolve().parent / "qoriq_ai_lab_store"
_QORIQ_MODELS = _QORIQ_STORE / "models"
_QORIQ_STORE.mkdir(exist_ok=True)
_QORIQ_MODELS.mkdir(exist_ok=True)
_QORIQ_HISTORY = _QORIQ_STORE / "experiments.json"

def _qoriq_history_read():
    try:
        return _qoriq_json.loads(_QORIQ_HISTORY.read_text(encoding="utf-8"))
    except Exception:
        return []

def _qoriq_history_write(items):
    _QORIQ_HISTORY.write_text(_qoriq_json.dumps(items, indent=2), encoding="utf-8")

class _QORIQAdvancedTrain(_QORIQBaseModel):
    csv_text: str
    target: str
    task: str = "auto"

class _QORIQSaveExperiment(_QORIQBaseModel):
    experiment: dict

class _QORIQAssistantRequest(_QORIQBaseModel):
    experiment: dict

@app.get("/ai-lab/advanced/health")
def qoriq_advanced_health():
    return {"status":"operational","history":True,"model_export":True,"assistant":True}

@app.get("/ai-lab/experiments")
def qoriq_list_experiments():
    return {"experiments":_qoriq_history_read()}

@app.post("/ai-lab/experiments")
def qoriq_save_experiment(body: _QORIQSaveExperiment):
    item = dict(body.experiment)
    item["id"] = str(_qoriq_uuid.uuid4())
    item["saved_at"] = _qoriq_datetime.utcnow().isoformat() + "Z"
    history = _qoriq_history_read()
    history.insert(0,item)
    _qoriq_history_write(history[:200])
    return {"saved":True,"experiment":item}

@app.delete("/ai-lab/experiments/{experiment_id}")
def qoriq_delete_experiment(experiment_id: str):
    history = _qoriq_history_read()
    updated = [x for x in history if x.get("id") != experiment_id]
    if len(updated) == len(history):
        raise _QORIQHTTPException(status_code=404,detail="Experiment not found")
    _qoriq_history_write(updated)
    return {"deleted":True}

@app.post("/ai-lab/advanced/train")
def qoriq_advanced_train(body: _QORIQAdvancedTrain):
    import io as _qoriq_io
    import pandas as _qoriq_pd
    import numpy as _qoriq_np
    if len(body.csv_text.encode("utf-8")) > 5 * 1024 * 1024:
        raise _QORIQHTTPException(413,"CSV exceeds 5 MB")
    try:
        df = _qoriq_pd.read_csv(_qoriq_io.StringIO(body.csv_text))
    except Exception as exc:
        raise _QORIQHTTPException(400,f"CSV parsing failed: {exc}")
    if body.target not in df.columns:
        raise _QORIQHTTPException(400,"Target column not found")
    df = df.dropna(subset=[body.target])
    if len(df) < 20 or len(df.columns) < 2:
        raise _QORIQHTTPException(400,"At least 20 usable rows and one feature are required")
    y = df[body.target]
    X = df.drop(columns=[body.target])
    if X.shape[1] == 0:
        raise _QORIQHTTPException(400,"No feature columns remain")
    task = body.task.lower()
    if task == "auto":
        task = "classification" if y.dtype == "object" or y.nunique() <= 20 else "regression"
    if task not in ("classification","regression"):
        raise _QORIQHTTPException(400,"Task must be classification or regression")
    if task == "classification" and y.nunique() < 2:
        raise _QORIQHTTPException(400,"Classification requires at least two target classes")
    if task == "classification" and y.value_counts().min() < 2:
        raise _QORIQHTTPException(400,"Each class needs at least two samples")
    numeric = X.select_dtypes(include=["number"]).columns.tolist()
    categorical = [c for c in X.columns if c not in numeric]
    transformers = []
    if numeric:
        transformers.append(("num",_qoriq_Pipeline([("impute",_qoriq_Imputer(strategy="median")),("scale",_qoriq_Scaler())]),numeric))
    if categorical:
        transformers.append(("cat",_qoriq_Pipeline([("impute",_qoriq_Imputer(strategy="most_frequent")),("encode",_qoriq_OHE(handle_unknown="ignore"))]),categorical))
    prep = _qoriq_CT(transformers)
    stratify = y if task == "classification" and y.value_counts().min() >= 2 else None
    try:
        Xtr,Xte,ytr,yte = _qoriq_split(X,y,test_size=0.2,random_state=42,stratify=stratify)
    except Exception as exc:
        raise _QORIQHTTPException(400,f"Could not split dataset: {exc}")
    candidates = (
        [("Random Forest",_qoriq_RFC(n_estimators=250,random_state=42,class_weight="balanced")),
         ("Extra Trees",_qoriq_ETC(n_estimators=250,random_state=42,class_weight="balanced")),
         ("Logistic Regression",_qoriq_LR(max_iter=2000,class_weight="balanced"))]
        if task == "classification" else
        [("Random Forest",_qoriq_RFR(n_estimators=250,random_state=42)),
         ("Extra Trees",_qoriq_ETR(n_estimators=250,random_state=42)),
         ("Ridge Regression",_qoriq_Ridge())]
    )
    results=[]
    best=None
    best_score=-float("inf")
    for name,estimator in candidates:
        pipe=_qoriq_Pipeline([("preprocess",prep),("model",estimator)])
        try:
            pipe.fit(Xtr,ytr)
            pred=pipe.predict(Xte)
            if task == "classification":
                metrics={"accuracy":float(_qoriq_acc(yte,pred)),"f1_macro":float(_qoriq_f1(yte,pred,average="macro",zero_division=0))}
                score=metrics["f1_macro"]
            else:
                rmse=float(_qoriq_np.sqrt(_qoriq_mse(yte,pred)))
                metrics={"mae":float(_qoriq_mae(yte,pred)),"rmse":rmse,"r2":float(_qoriq_r2(yte,pred))}
                score=-rmse
            results.append({"model":name,"metrics":metrics})
            if score>best_score:
                best_score=score
                best=(name,pipe)
        except Exception as exc:
            results.append({"model":name,"error":str(exc)})
    if best is None:
        raise _QORIQHTTPException(400,"No candidate model trained successfully")
    model_id=str(_qoriq_uuid.uuid4())
    model_path=_QORIQ_MODELS / f"{model_id}.joblib"
    _qoriq_joblib.dump({"pipeline":best[1],"features":list(X.columns),"target":body.target,"task":task},model_path)
    output={"id":model_id,"best_model":best[0],"task":task,"target":body.target,
            "rows":int(len(df)),"train_rows":int(len(Xtr)),"test_rows":int(len(Xte)),
            "features":list(X.columns),"comparison":results,
            "model_download":f"/ai-lab/models/{model_id}/download"}
    history=_qoriq_history_read()
    history.insert(0,dict(output,saved_at=_qoriq_datetime.utcnow().isoformat()+"Z"))
    _qoriq_history_write(history[:200])
    return output

from fastapi.responses import FileResponse as _QORIQFileResponse

@app.get("/ai-lab/models/{model_id}/download")
def qoriq_download_model(model_id: str):
    if not model_id.replace("-","").isalnum():
        raise _QORIQHTTPException(400,"Invalid model ID")
    path=_QORIQ_MODELS / f"{model_id}.joblib"
    if not path.exists():
        raise _QORIQHTTPException(404,"Model not found")
    return _QORIQFileResponse(path,filename=f"qoriq-model-{model_id}.joblib",media_type="application/octet-stream")

@app.post("/ai-lab/assistant")
def qoriq_ai_research_assistant(body: _QORIQAssistantRequest):
    e=body.experiment
    task=str(e.get("task","unknown")).lower()
    metrics=e.get("comparison",[])
    best=e.get("best_model","the selected model")
    advice=[
        f"The selected candidate is {best}. Treat it as a candidate, not a guaranteed best model.",
        "Use a larger, representative dataset and a separate untouched test set before relying on performance.",
        "Check for target leakage: remove features that contain information only available after the outcome.",
        "Compare against a simple baseline and use cross-validation to estimate performance stability.",
        "Review class balance and per-class precision/recall for classification, or residuals and error distribution for regression.",
        "Permutation importance indicates predictive reliance, not causation."
    ]
    if task == "classification":
        advice.append("Inspect the confusion matrix and class-specific recall; accuracy alone can hide minority-class failures.")
    elif task == "regression":
        advice.append("Compare MAE and RMSE with the target's natural scale, and inspect residual plots for systematic errors.")
    return {"assistant":"QORIQ AI Research Assistant","summary":f"Your {task} experiment selected {best}.","recommendations":advice,"validation_note":"Recommendations are rule-based and generated locally; they are not an independent validation of the model."}
