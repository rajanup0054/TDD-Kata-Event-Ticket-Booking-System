import { Router } from "express";
import { AuthService } from "../../application/authService";
import { loginSchema, registerSchema } from "../schemas/authSchemas";

export function createAuthRouter(auth: AuthService): Router {
  const router = Router();

  router.post("/register", async (req, res) => {
    const credentials = registerSchema.parse(req.body);
    res.status(201).json(await auth.register(credentials));
  });

  router.post("/login", async (req, res) => {
    const credentials = loginSchema.parse(req.body);
    res.json(await auth.login(credentials));
  });

  return router;
}