import { jwtVerify } from "jose";

const DEFAULT_ISSUER = "http://localhost:3000";
const DEFAULT_AUDIENCE = "http://localhost:5000";

export async function authenticateJwt(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Missing bearer token",
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({
      success: false,
      message: "JWT_SECRET is not configured",
    });
  }

  try {
    const token = authorization.slice("Bearer ".length);
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(secret),
      {
        algorithms: ["HS256"],
        issuer: process.env.JWT_ISSUER || DEFAULT_ISSUER,
        audience: process.env.JWT_AUDIENCE || DEFAULT_AUDIENCE,
      },
    );

    if (!payload.sub || typeof payload.role !== "string") {
      return res.status(401).json({
        success: false,
        message: "Invalid bearer token claims",
      });
    }

    req.auth = {
      id: payload.sub,
      role: payload.role,
      email: typeof payload.email === "string" ? payload.email : undefined,
      name: typeof payload.name === "string" ? payload.name : undefined,
    };
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired bearer token",
    });
  }
}

export function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.auth || !allowedRoles.includes(req.auth.role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden",
      });
    }

    next();
  };
}
