import { sendPasswordResetEmail } from "./services/emailService";
import { randomBytes, createHash } from "crypto";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "./prisma";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing from backend/.env");
}

const app = express();
app.set('trust proxy', 1);

type AuthPayload = {
  ownerId: string;
  email: string;
};

function authenticateToken(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please log in."
    });
  }

  const token = authHeader.slice(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET!) as AuthPayload;

    if (
      typeof decoded.ownerId !== "string" ||
      typeof decoded.email !== "string"
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid authentication token."
      });
    }

    res.locals.auth = decoded;
    next();
  } catch {
    return res.status(403).json({
      success: false,
      message: "Invalid or expired authentication token."
    });
  }
}

function getOwnerId(res: express.Response): string {
  return (res.locals.auth as AuthPayload).ownerId;
}

type GuardianAuthPayload = { role: "guardian"; guardianId: string; willId: string };

function authenticateGuardianToken(req: express.Request, res: express.Response, next: express.NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ success: false, message: "Guardian session required." });
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET!) as GuardianAuthPayload;
    if (decoded.role !== "guardian" || typeof decoded.guardianId !== "string" || typeof decoded.willId !== "string") {
      return res.status(403).json({ success: false, message: "Invalid guardian session." });
    }
    res.locals.guardianAuth = decoded;
    return next();
  } catch {
    return res.status(403).json({ success: false, message: "Guardian session is invalid or expired." });
  }
}

async function getOwnedWill(willId: string, ownerId: string) {
  return prisma.digitalWill.findFirst({
    where: {
      id: willId,
      ownerId
    },
    include: {
      guardians: true,
      heirs: true,
      owner: true,
      guardianVotes: true
    }
  });
}

// --------------------------------------------------
// SECURITY AND MIDDLEWARE
// --------------------------------------------------

app.use(helmet());

app.use(
  cors({
    origin: (process.env.FRONTEND_URL || "http://localhost:3000").split(",").map((value) => value.trim()).concat(["http://localhost:3000", "http://127.0.0.1:3000"])
  })
);

app.use(express.json({ limit: "1mb" }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  }
});

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many write requests. Please try again later."
  }
});

app.use("/api", apiLimiter);

app.use("/api", (req, res, next) => {
  if (req.method === "POST") {
    return writeLimiter(req, res, next);
  }

  next();
});

// --------------------------------------------------
// DEMO CONFIGURATION
// --------------------------------------------------

const DEMO_MODE = process.env.DEMO_MODE === "true";

const DEMO_INACTIVITY_SECONDS =
  Number(process.env.DEMO_INACTIVITY_SECONDS) || 60;

// --------------------------------------------------
// PUBLIC ROUTES
// --------------------------------------------------

app.get("/", (_req, res) => {
  res.json({
    name: "AetherPulse",
    description: "Decentralized Autonomous Post-Mortem Protocol",
    status: "operational",
    demoMode: DEMO_MODE
  });
});

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    service: "AetherPulse Backend",
    timestamp: new Date().toISOString()
  });
});

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, valid email, and password (8ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“72 bytes) are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingOwner = await prisma.owner.findUnique({
      where: { email: normalizedEmail }
    });

    if (existingOwner) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const owner = await prisma.owner.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword
      }
    });

    const token = jwt.sign(
      {
        ownerId: owner.id,
        email: owner.email
      },
      JWT_SECRET!,
      { expiresIn: "2h" }
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token,
      owner: {
        id: owner.id,
        name: owner.name,
        email: owner.email
      }
    });
  } catch (error) {
    console.error("Registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not create account."
    });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const owner = await prisma.owner.findUnique({
      where: {
        email: email.trim().toLowerCase()
      }
    });

    if (!owner || !owner.password) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials."
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      owner.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials."
      });
    }

    const token = jwt.sign(
      {
        ownerId: owner.id,
        email: owner.email
      },
      JWT_SECRET!,
      { expiresIn: "2h" }
    );

    return res.json({
      success: true,
      message: "Login successful.",
      token,
      owner: {
        id: owner.id,
        name: owner.name,
        email: owner.email
      }
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not log in."
    });
  }
});


// QORIQ PASSWORD RESET
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later."
  }
});

app.post("/api/auth/forgot-password", passwordResetLimiter, async (req, res) => {
  const genericMessage =
    "If an account exists for that email, a password reset link has been sent.";

  try {
    const email = String(req.body?.email || "").trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(200).json({
        success: true,
        message: genericMessage
      });
    }

    const owner = await prisma.owner.findUnique({
      where: { email }
    });

    if (owner) {
      await prisma.passwordResetToken.deleteMany({
        where: { ownerId: owner.id }
      });

      const rawToken = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");

      await prisma.passwordResetToken.create({
        data: {
          tokenHash,
          ownerId: owner.id,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000)
        }
      });

      const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000")
        .replace(/\/$/, "");

      try {
        await sendPasswordResetEmail(
          owner.email,
          `${frontendUrl}/reset-password?token=${rawToken}`
        );
      } catch (emailError) {
        await prisma.passwordResetToken.deleteMany({
          where: { tokenHash }
        });
        console.error("QORIQ reset email failed:", emailError);
      }
    }

    return res.json({
      success: true,
      message: genericMessage
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(200).json({
      success: true,
      message: genericMessage
    });
  }
});

app.post("/api/auth/reset-password", passwordResetLimiter, async (req, res) => {
  try {
    const token = String(req.body?.token || "").trim();
    const password = String(req.body?.password || "");

    if (!token || password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Provide a valid reset token and a password of at least 8 characters."
      });
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");

    const resetRecord = await prisma.passwordResetToken.findFirst({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: new Date() }
      }
    });

    if (!resetRecord) {
      return res.status(400).json({
        success: false,
        message: "This reset link is invalid, expired, or already used."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    await prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          id: resetRecord.id,
          usedAt: null,
          expiresAt: { gt: new Date() }
        },
        data: { usedAt: new Date() }
      });

      if (claimed.count !== 1) {
        throw new Error("Reset token already used or expired.");
      }

      await tx.owner.update({
        where: { id: resetRecord.ownerId },
        data: { password: hashedPassword }
      });

      await tx.passwordResetToken.deleteMany({
        where: {
          ownerId: resetRecord.ownerId,
          id: { not: resetRecord.id }
        }
      });
    });

    return res.json({
      success: true,
      message: "Your QORIQ password has been reset. You can now sign in."
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(400).json({
      success: false,
      message: "Could not reset password. The link may have expired or already been used."
    });
  }
});

// END QORIQ PASSWORD RESET
app.get("/api/auth/me", authenticateToken, async (_req, res) => {
  try {
    const ownerId = getOwnerId(res);

    const owner = await prisma.owner.findUnique({
      where: { id: ownerId },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true
      }
    });

    if (!owner) {
      return res.status(404).json({
        success: false,
        message: "Owner account not found."
      });
    }

    return res.json({
      success: true,
      owner
    });
  } catch (error) {
    console.error("Authentication check error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not verify account."
    });
  }
});

// --------------------------------------------------
// DATABASE TEST
// --------------------------------------------------

app.get("/api/db-test", authenticateToken, async (_req, res) => {
  try {
    await prisma.$connect();

    const ownerCount = await prisma.owner.count();

    return res.json({
      success: true,
      message: "Database connected successfully",
      owners: ownerCount
    });
  } catch (error) {
    console.error("Database test error:", error);

    return res.status(500).json({
      success: false,
      message: "Database connection failed"
    });
  }
});

// --------------------------------------------------
// DIGITAL WILLS
// --------------------------------------------------

app.get(
  "/api/wills/:ownerId",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = getOwnerId(res);

      if (req.params.ownerId !== ownerId) {
        return res.status(403).json({
          success: false,
          message: "You cannot access another owner's digital wills."
        });
      }

      const owner = await prisma.owner.findUnique({
        where: { id: ownerId },
        select: {
          id: true,
          name: true
        }
      });

      if (!owner) {
        return res.status(404).json({
          success: false,
          message: "Owner not found."
        });
      }

      const wills = await prisma.digitalWill.findMany({
        where: { ownerId },
        include: {
          guardians: true,
          heirs: true,
          guardianVotes: true
        },
        orderBy: {
          createdAt: "desc"
        }
      });

      return res.json({
        success: true,
        owner,
        total: wills.length,
        wills
      });
    } catch (error) {
      console.error("Get digital wills error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not retrieve digital wills."
      });
    }
  }
);

app.post("/api/wills", authenticateToken, async (req, res) => {
  try {
    const ownerId = getOwnerId(res);
    const { title, inactivityDays } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "A valid title is required."
      });
    }

    const days = inactivityDays === undefined ? 30 : inactivityDays;

    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return res.status(400).json({
        success: false,
        message: "inactivityDays must be between 1 and 365."
      });
    }

    const will = await prisma.digitalWill.create({
      data: {
        title: title.trim(),
        ownerId,
        inactivityDays: days
      }
    });

    return res.status(201).json({
      success: true,
      message: "Digital will created successfully.",
      will
    });
  } catch (error) {
    console.error("Create will error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not create digital will."
    });
  }
});

// --------------------------------------------------
// GUARDIANS
// --------------------------------------------------

app.post(
  "/api/wills/:willId/guardians",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = getOwnerId(res);
      const willId = String(req.params.willId);
      const { name, email } = req.body;

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        !name.trim() ||
        !email.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid guardian name and email are required."
        });
      }

      const will = await getOwnedWill(willId, ownerId);

      if (!will) {
        return res.status(404).json({
          success: false,
          message: "Digital will not found."
        });
      }

      const guardian = await prisma.guardian.create({
        data: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          willId
        }
      });

      return res.status(201).json({
        success: true,
        message: "Guardian added successfully.",
        guardian
      });
    } catch (error) {
      console.error("Add guardian error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not add guardian."
      });
    }
  }
);

// --------------------------------------------------
// INDEPENDENT GUARDIAN ACCESS
// --------------------------------------------------

app.post("/api/wills/:willId/guardians/:guardianId/invite", authenticateToken, writeLimiter, async (req, res) => {
  try {
    const ownerId = getOwnerId(res);
    const willId = String(req.params.willId);
    const guardianId = String(req.params.guardianId);
    const will = await prisma.digitalWill.findFirst({
      where: { id: willId, ownerId },
      include: { guardians: { where: { id: guardianId } } }
    });
    const guardian = will?.guardians[0];
    if (!will || !guardian) return res.status(404).json({ success: false, message: "Guardian or digital will not found." });

    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.$transaction([
      prisma.guardianAccessToken.updateMany({ where: { guardianId, usedAt: null }, data: { usedAt: new Date() } }),
      prisma.guardianAccessToken.create({ data: { guardianId, tokenHash, expiresAt } })
    ]);
    const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000").split(",")[0].trim().replace(/\/$/, "");
    const inviteUrl = `${frontendUrl}/guardian-access?token=${encodeURIComponent(rawToken)}`;
    const { sendGuardianInvitationEmail } = await import("./services/emailService");
    await sendGuardianInvitationEmail(guardian.email, inviteUrl, guardian.name, will.title);
    await prisma.auditEvent.create({ data: { eventType: "GUARDIAN_INVITATION_SENT", details: JSON.stringify({ willId, guardianId, timestamp: new Date().toISOString() }) } });
    return res.status(200).json({ success: true, message: `Invitation sent to ${guardian.email}. The link expires in 24 hours.` });
  } catch (error) {
    console.error("Guardian invitation error:", error);
    return res.status(500).json({ success: false, message: "Could not send guardian invitation. Check the email service configuration." });
  }
});

app.post("/api/guardian/auth/verify", writeLimiter, async (req, res) => {
  try {
    const token = req.body?.token;
    if (typeof token !== "string" || token.length < 32 || token.length > 256) return res.status(400).json({ success: false, message: "A valid invitation token is required." });
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const record = await prisma.guardianAccessToken.findUnique({ where: { tokenHash }, include: { guardian: { include: { will: true } } } });
    if (!record || record.usedAt || record.expiresAt <= new Date()) return res.status(400).json({ success: false, message: "This invitation link is invalid, expired, or already used. Ask the owner to send a new invitation." });
    const consumed = await prisma.guardianAccessToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (consumed.count !== 1) return res.status(409).json({ success: false, message: "This invitation link has already been used." });
    const guardianToken = jwt.sign({ role: "guardian", guardianId: record.guardianId, willId: record.guardian.willId }, JWT_SECRET!, { expiresIn: "2h" });
    return res.json({ success: true, token: guardianToken, guardian: { name: record.guardian.name, email: record.guardian.email }, will: { id: record.guardian.will.id, title: record.guardian.will.title, status: record.guardian.will.status } });
  } catch (error) {
    console.error("Guardian verification error:", error);
    return res.status(500).json({ success: false, message: "Could not verify guardian invitation." });
  }
});

app.get("/api/guardian/session", authenticateGuardianToken, async (_req, res) => {
  const auth = res.locals.guardianAuth as GuardianAuthPayload;
  const guardian = await prisma.guardian.findFirst({ where: { id: auth.guardianId, willId: auth.willId }, include: { will: { select: { id: true, title: true, status: true } }, votes: true } });
  if (!guardian) return res.status(404).json({ success: false, message: "Guardian record not found." });
  return res.json({ success: true, guardian: { id: guardian.id, name: guardian.name, email: guardian.email }, will: guardian.will, votes: guardian.votes });
});

// --------------------------------------------------
// HEIRS
// --------------------------------------------------

app.post(
  "/api/wills/:willId/heirs",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = getOwnerId(res);
      const willId = String(req.params.willId);
      const { name, email } = req.body;

      if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        !name.trim() ||
        !email.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Valid heir name and email are required."
        });
      }

      const will = await getOwnedWill(willId, ownerId);

      if (!will) {
        return res.status(404).json({
          success: false,
          message: "Digital will not found."
        });
      }

      const heir = await prisma.heir.create({
        data: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          willId
        }
      });

      return res.status(201).json({
        success: true,
        message: "Heir added successfully.",
        heir
      });
    } catch (error) {
      console.error("Add heir error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not add heir."
      });
    }
  }
);

// --------------------------------------------------
// HEARTBEAT
// --------------------------------------------------

app.post("/api/heartbeat", authenticateToken, async (req, res) => {
  try {
    const ownerId = getOwnerId(res);

    if (
      req.body.ownerId !== undefined &&
      req.body.ownerId !== ownerId
    ) {
      return res.status(403).json({
        success: false,
        message: "Owner identity mismatch."
      });
    }

    // Record authenticated heartbeat.
    const heartbeat = await prisma.heartbeatEvent.create({
      data: {
        ownerId,
        status: "ACTIVE"
      }
    });

    // Log every successful heartbeat.
    const heartbeatAudit = await prisma.auditEvent.create({
      data: {
        eventType: "HEARTBEAT_RECEIVED",
        details: JSON.stringify({
          ownerId,
          heartbeatId: heartbeat.id,
          timestamp: heartbeat.createdAt.toISOString(),
          status: "ACTIVE",
          message: "Authenticated owner heartbeat received successfully."
        })
      }
    });

    // Find wills awaiting inactivity review.
    const pendingWills = await prisma.digitalWill.findMany({
      where: {
        ownerId,
        status: "REVIEW_REQUIRED"
      }
    });

    // Cancel pending review after owner recovery.
    for (const will of pendingWills) {
      await prisma.digitalWill.update({
        where: { id: will.id },
        data: {
          status: "DRAFT"
        }
      });

      await prisma.auditEvent.create({
        data: {
          eventType: "OWNER_RECOVERY",
          details: JSON.stringify({
            willId: will.id,
            ownerId,
            heartbeatId: heartbeat.id,
            recoveredAt: new Date().toISOString(),
            message:
              "Owner sent a fresh heartbeat. Pending inactivity review cancelled."
          })
        }
      });
    }

    return res.status(201).json({
      success: true,
      message:
        pendingWills.length > 0
          ? "Heartbeat recorded. Pending inactivity review cancelled."
          : "Heartbeat recorded successfully.",
      recoveryTriggered: pendingWills.length > 0,
      recoveredWills: pendingWills.length,
      heartbeat,
      auditEvent: {
        id: heartbeatAudit.id,
        eventType: heartbeatAudit.eventType,
        createdAt: heartbeatAudit.createdAt
      }
    });
  } catch (error) {
    console.error("Heartbeat error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not record heartbeat."
    });
  }
});

// Get latest heartbeat.
app.get(
  "/api/heartbeat/:ownerId",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = getOwnerId(res);

      if (req.params.ownerId !== ownerId) {
        return res.status(403).json({
          success: false,
          message: "You cannot access another owner's heartbeat."
        });
      }

      const latestHeartbeat = await prisma.heartbeatEvent.findFirst({
        where: { ownerId },
        orderBy: { createdAt: "desc" }
      });

      return res.json({
        success: true,
        hasHeartbeat: latestHeartbeat !== null,
        latestHeartbeat
      });
    } catch (error) {
      console.error("Latest heartbeat error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not retrieve latest heartbeat."
      });
    }
  }
);

// --------------------------------------------------
// INACTIVITY DETECTION
// --------------------------------------------------

app.get(
  "/api/inactivity/:ownerId",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = getOwnerId(res);

      if (req.params.ownerId !== ownerId) {
        return res.status(403).json({
          success: false,
          message: "You cannot assess another owner's inactivity."
        });
      }

      const owner = await prisma.owner.findUnique({
        where: { id: ownerId },
        select: {
          id: true,
          name: true
        }
      });

      if (!owner) {
        return res.status(404).json({
          success: false,
          message: "Owner not found."
        });
      }

      const latestHeartbeat = await prisma.heartbeatEvent.findFirst({
        where: { ownerId },
        orderBy: { createdAt: "desc" }
      });

      if (!latestHeartbeat) {
        return res.json({
          success: true,
          inactive: false,
          message:
            "No heartbeat found. Monitoring cannot determine inactivity yet."
        });
      }

      const wills = await prisma.digitalWill.findMany({
        where: { ownerId }
      });

      if (wills.length === 0) {
        return res.json({
          success: true,
          inactive: false,
          message: "No digital will found for this owner."
        });
      }

      const now = Date.now();

      const lastHeartbeatTime =
        new Date(latestHeartbeat.createdAt).getTime();

      const inactiveSeconds = Math.max(
        0,
        Math.floor((now - lastHeartbeatTime) / 1000)
      );

      const results = [];

      for (const will of wills) {
        const thresholdSeconds = DEMO_MODE
          ? DEMO_INACTIVITY_SECONDS
          : will.inactivityDays * 24 * 60 * 60;

        const inactive = inactiveSeconds >= thresholdSeconds;

        let currentStatus = will.status;

        if (inactive && will.status === "DRAFT") {
          const updatedWill = await prisma.digitalWill.update({
            where: { id: will.id },
            data: {
              status: "REVIEW_REQUIRED"
            }
          });

          currentStatus = updatedWill.status;

          await prisma.auditEvent.create({
            data: {
              eventType: "INACTIVITY_DETECTED",
              details: JSON.stringify({
                willId: will.id,
                ownerId,
                inactiveSeconds,
                thresholdSeconds
              })
            }
          });
        }

        results.push({
          willId: will.id,
          title: will.title,
          status: currentStatus,
          inactivityDays: will.inactivityDays,
          inactive,
          inactiveSeconds,
          thresholdSeconds,
          remainingSeconds: Math.max(
            0,
            thresholdSeconds - inactiveSeconds
          )
        });
      }

      return res.json({
        success: true,
        owner,
        demoMode: DEMO_MODE,
        lastHeartbeat: latestHeartbeat.createdAt,
        results,
        message:
          "Inactivity assessment completed. This is not proof of death and does not authorize asset release."
      });
    } catch (error) {
      console.error("Inactivity detection error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not assess owner inactivity."
      });
    }
  }
);

// --------------------------------------------------
// GUARDIAN VOTING — INDEPENDENT GUARDIAN SESSION ONLY
// --------------------------------------------------

// Owner-authenticated submissions are deliberately rejected. Guardian identity
// is derived exclusively from the short-lived guardian JWT, never from request data.
app.post("/api/wills/:willId/guardian-votes", authenticateToken, async (_req, res) => {
  return res.status(403).json({ success: false, message: "Owner-submitted guardian votes are disabled. Use the independent guardian invitation link." });
});

app.post("/api/guardian/votes", authenticateGuardianToken, async (req, res) => {
  try {
    const auth = res.locals.guardianAuth as GuardianAuthPayload;
    const decision = req.body?.decision;
    if (decision !== "APPROVE" && decision !== "REJECT") return res.status(400).json({ success: false, message: "Decision must be APPROVE or REJECT." });
    const will = await prisma.digitalWill.findUnique({ where: { id: auth.willId }, include: { guardians: true } });
    if (!will || !will.guardians.some(g => g.id === auth.guardianId)) return res.status(403).json({ success: false, message: "Guardian is not registered for this will." });
    if (will.status !== "REVIEW_REQUIRED") return res.status(409).json({ success: false, message: `Voting is unavailable. Current status: ${will.status}` });
    if (will.guardians.length < 3) return res.status(400).json({ success: false, message: "At least three registered guardians are required." });

    const result = await prisma.$transaction(async (tx) => {
      const vote = await tx.guardianVote.create({ data: { guardianId: auth.guardianId, willId: auth.willId, decision } });
      const approvals = await tx.guardianVote.count({ where: { willId: auth.willId, decision: "APPROVE" } });
      const rejections = await tx.guardianVote.count({ where: { willId: auth.willId, decision: "REJECT" } });
      const requiredVotes = Math.max(2, Math.ceil(will.guardians.length * 2 / 3));
      const finalStatus = approvals >= requiredVotes ? "GUARDIAN_APPROVED" : rejections >= requiredVotes ? "GUARDIAN_REJECTED" : will.status;
      if (finalStatus !== will.status) await tx.digitalWill.update({ where: { id: auth.willId }, data: { status: finalStatus } });
      await tx.auditEvent.create({ data: { eventType: "GUARDIAN_VOTE", details: JSON.stringify({ willId: auth.willId, guardianId: auth.guardianId, decision, approvals, rejections, requiredVotes, finalStatus, timestamp: new Date().toISOString() }) } });
      return { vote, approvals, rejections, requiredVotes, finalStatus };
    });
    return res.status(201).json({ success: true, message: "Guardian vote recorded.", vote: result.vote, voting: { approvals: result.approvals, rejections: result.rejections, requiredVotes: result.requiredVotes, totalGuardians: will.guardians.length, status: result.finalStatus }, assetReleaseAuthorized: false, warning: "Email access verification confirms control of the invited email address only; it does not verify legal identity or authorize asset transfer." });
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") return res.status(409).json({ success: false, message: "This guardian has already voted on this will." });
    console.error("Independent guardian vote error:", error);
    return res.status(500).json({ success: false, message: "Could not record guardian vote." });
  }
});

// --------------------------------------------------
// DEMO RELEASE REQUEST
// --------------------------------------------------

app.post(
  "/api/wills/:willId/release-request",
  authenticateToken,
  async (req, res) => {
    try {
      const ownerId = getOwnerId(res);
      const willId = String(req.params.willId);
      const { confirmation } = req.body;

      if (confirmation !== "REQUEST_DEMO_RELEASE") {
        return res.status(400).json({
          success: false,
          message: "Explicit demo release confirmation is required."
        });
      }

      if (!DEMO_MODE) {
        return res.status(403).json({
          success: false,
          message:
            "This prototype release endpoint is disabled outside demo mode."
        });
      }

      const will = await prisma.digitalWill.findFirst({
        where: {
          id: willId,
          ownerId
        },
        include: {
          owner: true,
          guardians: true,
          heirs: true
        }
      });

      if (!will) {
        return res.status(404).json({
          success: false,
          message: "Digital will not found."
        });
      }

      if (will.status !== "GUARDIAN_APPROVED") {
        return res.status(409).json({
          success: false,
          message:
            "Release request blocked. Guardian approval is required first.",
          currentStatus: will.status
        });
      }

      const approvals = await prisma.guardianVote.count({
        where: {
          willId,
          decision: "APPROVE"
        }
      });

      const requiredVotes = Math.max(
        2,
        Math.ceil((will.guardians.length * 2) / 3)
      );

      if (
        will.guardians.length < 3 ||
        approvals < requiredVotes ||
        will.heirs.length === 0
      ) {
        return res.status(409).json({
          success: false,
          message:
            "Release safeguards failed. Check guardian quorum and registered heirs.",
          approvals,
          requiredVotes,
          guardianCount: will.guardians.length,
          heirCount: will.heirs.length
        });
      }

      const requestDetails = {
        willId: will.id,
        ownerId,
        ownerName: will.owner.name,
        heirCount: will.heirs.length,
        guardianApprovals: approvals,
        requiredVotes,
        requestedAt: new Date().toISOString(),
        mode: "DEMO",
        actualAssetTransfer: false,
        message:
          "Demo release request recorded. No funds, keys, or assets were transferred."
      };

      const auditEvent = await prisma.auditEvent.create({
        data: {
          eventType: "DEMO_RELEASE_REQUESTED",
          details: JSON.stringify(requestDetails)
        }
      });

      return res.status(201).json({
        success: true,
        message: "Demo release request recorded successfully.",
        releaseRequest: requestDetails,
        auditEventId: auditEvent.id,
        actualAssetTransfer: false,
        warning:
          "This prototype does not transfer assets or prove death. Production use requires authenticated guardian identities, owner-approved signed instructions, secure key management, and legal review."
      });
    } catch (error) {
      console.error("Release request error:", error);

      return res.status(500).json({
        success: false,
        message: "Could not create demo release request."
      });
    }
  }
);

// --------------------------------------------------
// OWNER-SCOPED AUDIT HISTORY
// --------------------------------------------------

app.get("/api/audit", authenticateToken, async (req, res) => {
  try {
    const ownerId = getOwnerId(res);
    const requestedLimit = req.query.limit;

    let limit = 100;

    if (requestedLimit !== undefined) {
      if (
        typeof requestedLimit !== "string" ||
        !/^\d+$/.test(requestedLimit)
      ) {
        return res.status(400).json({
          success: false,
          message: "Limit must be a valid positive number."
        });
      }

      limit = Number(requestedLimit);

      if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
        return res.status(400).json({
          success: false,
          message: "Limit must be between 1 and 500."
        });
      }
    }

    const events = await prisma.auditEvent.findMany({
      where: {
        details: {
          contains: ownerId
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: limit
    });

    const auditEvents = events.map((event) => {
      let parsedDetails: unknown;

      try {
        parsedDetails = JSON.parse(event.details);
      } catch {
        parsedDetails = event.details;
      }

      return {
        id: event.id,
        eventType: event.eventType,
        details: parsedDetails,
        createdAt: event.createdAt
      };
    });

    return res.json({
      success: true,
      total: auditEvents.length,
      limit,
      events: auditEvents
    });
  } catch (error) {
    console.error("Audit history error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve audit history."
    });
  }
});

// --------------------------------------------------

// --------------------------------------------------
// QORIQ SENTINEL - AUTHENTICATED AI ANALYSIS
// --------------------------------------------------

app.post("/api/sentinel/analyze", authenticateToken, apiLimiter, async (req, res) => {
  try {
    const ownerId = getOwnerId(res);

    const heartbeatEvents = await prisma.heartbeatEvent.findMany({
      where: { ownerId },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { createdAt: true }
    });

    const chronological = heartbeatEvents.reverse();

    const intervals = [];

    for (let i = 1; i < chronological.length; i++) {
      const minutes =
        (new Date(chronological[i].createdAt).getTime() -
          new Date(chronological[i - 1].createdAt).getTime()) / 60000;

      if (Number.isFinite(minutes) && minutes >= 0) {
        intervals.push(minutes);
      }
    }

    if (intervals.length < 5) {
      return res.status(200).json({
        success: true,
        status: "insufficient_data",
        heartbeatCount: heartbeatEvents.length,
        requiredIntervals: 5,
        availableIntervals: intervals.length,
        message: "More real heartbeat history is required for AI analysis."
      });
    }

    const aiBaseUrl = (process.env.AI_ENGINE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
    const aiResponse = await fetch(`${aiBaseUrl}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intervals })
    });

    if (!aiResponse.ok) {
      return res.status(502).json({
        success: false,
        message: "Sentinel AI engine returned an error."
      });
    }

    const analysis = await aiResponse.json();

    return res.json({
      success: true,
      status: analysis.status,
      heartbeatCount: heartbeatEvents.length,
      intervalsAnalyzed: intervals.length,
      analysis,
      warning: "INACTIVITY IS NOT PROOF OF DEATH. This analysis cannot approve guardians or authorize asset release."
    });
  } catch (error) {
    console.error("Sentinel analysis error:", error);

    return res.status(502).json({
      success: false,
      message: "Sentinel analysis could not be completed."
    });
  }
});


// --------------------------------------------------
// QORIQ INTELLIGENCE - OWNER-SCOPED ANALYTICS
// --------------------------------------------------

app.get("/api/intelligence/analytics", authenticateToken, apiLimiter, async (req, res) => {
  try {
    const ownerId = getOwnerId(res);

    const [owner, wills, heartbeats] = await Promise.all([
      prisma.owner.findUnique({
        where: { id: ownerId },
        select: { createdAt: true }
      }),
      prisma.digitalWill.findMany({
        where: { ownerId },
        include: {
          guardians: {
            include: {
              votes: {
                select: {
                  decision: true,
                  createdAt: true
                }
              }
            }
          },
          heirs: true
        }
      }),
      prisma.heartbeatEvent.findMany({
        where: { ownerId },
        orderBy: { createdAt: "desc" },
        take: 1000,
        select: {
          createdAt: true,
          status: true
        }
      })
    ]);

    if (!owner) {
      return res.status(404).json({
        success: false,
        message: "Owner account not found."
      });
    }

    const guardians = wills.flatMap(will => will.guardians);
    const heirs = wills.flatMap(will => will.heirs);
    const votes = guardians.flatMap(guardian => guardian.votes);

    const chronological = [...heartbeats].reverse();
    const intervals: number[] = [];

    for (let i = 1; i < chronological.length; i++) {
      const minutes =
        (new Date(chronological[i].createdAt).getTime() -
         new Date(chronological[i - 1].createdAt).getTime()) / 60000;

      if (Number.isFinite(minutes) && minutes >= 0) {
        intervals.push(minutes);
      }
    }

    const meanInterval = intervals.length
      ? intervals.reduce((sum, value) => sum + value, 0) / intervals.length
      : null;

    const decisionBreakdown: Record<string, number> = {};

    for (const vote of votes) {
      const decision = vote.decision.toUpperCase();
      decisionBreakdown[decision] =
        (decisionBreakdown[decision] || 0) + 1;
    }

    const heartbeatStatus: Record<string, number> = {};

    for (const event of heartbeats) {
      const status = event.status.toUpperCase();
      heartbeatStatus[status] =
        (heartbeatStatus[status] || 0) + 1;
    }

    return res.json({
      success: true,
      scope: "authenticated_owner",
      generatedAt: new Date().toISOString(),

      account: {
        createdAt: owner.createdAt
      },

      digitalLegacy: {
        totalWills: wills.length,
        activeWills: wills.filter(
          will => will.status.toUpperCase() === "ACTIVE"
        ).length,
        guardians: guardians.length,
        heirs: heirs.length,
        guardianVotes: votes.length,
        voteDecisions: decisionBreakdown
      },

      activity: {
        heartbeatCount: heartbeats.length,
        intervalsAnalyzed: intervals.length,
        meanIntervalMinutes: meanInterval === null
          ? null
          : Number(meanInterval.toFixed(2)),
        heartbeatStatuses: heartbeatStatus
      },

      limitations: [
        "Metrics represent this authenticated owner's records only.",
        "Guardian response time cannot be calculated because guardian creation timestamps are not stored.",
        "Platform-wide business metrics are not represented."
      ]
    });

  } catch (error) {
    console.error("QORIQ intelligence analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Intelligence analytics could not be generated."
    });
  }
});

app.get("/api/intelligence/heartbeat-history", authenticateToken, apiLimiter, async (req, res) => {
  try {
    const ownerId = getOwnerId(res);

    const events = await prisma.heartbeatEvent.findMany({
      where: { ownerId },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true, createdAt: true, status: true }
    });

    const history = events.map((event, index) => ({
      timestamp: event.createdAt,
      status: event.status,
      intervalMinutes: index > 0
        ? Number(((new Date(event.createdAt).getTime() -
          new Date(events[index - 1].createdAt).getTime()) / 60000).toFixed(2))
        : null
    }));

    res.json({
      success: true,
      count: history.length,
      history
    });
  } catch (error) {
    console.error("Heartbeat history error:", error);
    res.status(500).json({ success: false, message: "Could not load heartbeat history." });
  }
});

// START SERVER
// --------------------------------------------------

const PORT = Number(process.env.PORT) || 4000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`AetherPulse API running at http://127.0.0.1:${PORT}`);
  console.log(`Demo mode: ${DEMO_MODE ? "ON" : "OFF"}`);
});




