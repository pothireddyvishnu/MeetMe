import { Router } from "express";
import { userController } from "../controllers/user.controller.js";

export function userRoutes(cookies, address) {
    const router = Router();
    const { login, register, session, updateProfile, logout, getUserHistory } = userController(cookies, address);
    router.post("/login", login);
    router.post("/register", register);
    router.get("/session", session);
    router.patch("/profile", updateProfile);
    router.post("/logout", logout);
    router.get("/get_all_activity", getUserHistory);
    return router;
}
