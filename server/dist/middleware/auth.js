"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateToken = exports.optionalAuth = exports.authenticateToken = void 0;
exports.verifyFirebaseIdToken = verifyFirebaseIdToken;
exports.verifyToken = verifyToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const config_1 = __importDefault(require("../config"));
const User_1 = __importDefault(require("../models/User"));
const FIREBASE_API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
async function verifyFirebaseIdToken(idToken) {
    try {
        if (!FIREBASE_API_KEY) {
            console.warn('FIREBASE_API_KEY not configured');
            return null;
        }
        const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
        });
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Firebase token verification failed:', response.status, errorText);
            return null;
        }
        const data = await response.json();
        if (data.users && data.users.length > 0) {
            return { uid: data.users[0].localId, email: data.users[0].email };
        }
        return null;
    }
    catch (error) {
        console.error('Firebase token verification error:', error);
        return null;
    }
}
async function verifyToken(token) {
    // Try Firebase ID token first
    const firebaseUser = await verifyFirebaseIdToken(token);
    if (firebaseUser) {
        const user = await User_1.default.findByFirebaseUid(firebaseUser.uid);
        if (user) {
            return { userId: user.id, firebaseUid: firebaseUser.uid };
        }
    }
    // Fallback to custom JWT
    try {
        const decoded = jsonwebtoken_1.default.verify(token, config_1.default.jwt.secret);
        const user = await User_1.default.findById(decoded.userId);
        if (user) {
            return { userId: user.id, firebaseUid: decoded.firebaseUid };
        }
    }
    catch {
        // Invalid JWT
    }
    return null;
}
const authenticateToken = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) {
            res.status(401).json({ error: 'Access token required' });
            return;
        }
        const verified = await verifyToken(token);
        if (!verified) {
            res.status(403).json({ error: 'Invalid or expired token' });
            return;
        }
        const user = await User_1.default.findById(verified.userId);
        if (!user) {
            res.status(401).json({ error: 'User not found' });
            return;
        }
        req.user = user;
        req.userId = user.id;
        next();
    }
    catch (error) {
        res.status(403).json({ error: 'Invalid or expired token' });
    }
};
exports.authenticateToken = authenticateToken;
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (token) {
            const verified = await verifyToken(token);
            if (verified) {
                const user = await User_1.default.findById(verified.userId);
                if (user) {
                    req.user = user;
                    req.userId = user.id;
                }
            }
        }
        next();
    }
    catch {
        next();
    }
};
exports.optionalAuth = optionalAuth;
const generateToken = (userId, firebaseUid) => {
    return jsonwebtoken_1.default.sign({ userId, firebaseUid }, config_1.default.jwt.secret, { expiresIn: config_1.default.jwt.expiresIn });
};
exports.generateToken = generateToken;
exports.default = { authenticateToken: exports.authenticateToken, optionalAuth: exports.optionalAuth, generateToken: exports.generateToken, verifyToken };
//# sourceMappingURL=auth.js.map