"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserController = void 0;
const User_1 = __importDefault(require("../models/User"));
const auth_1 = require("../middleware/auth");
exports.UserController = {
    async getProfile(req, res) {
        try {
            const userId = req.userId;
            const user = await User_1.default.findById(userId);
            if (!user) {
                res.status(404).json({ error: 'User not found' });
                return;
            }
            res.json({ user: this.sanitizeUser(user) });
        }
        catch (error) {
            console.error('Get profile error:', error);
            res.status(500).json({ error: 'Failed to get profile' });
        }
    },
    async updateProfile(req, res) {
        try {
            const userId = req.userId;
            const { username, displayName, avatarUrl, bio } = req.body;
            const updateData = {};
            if (username !== undefined)
                updateData.username = username;
            if (displayName !== undefined)
                updateData.display_name = displayName;
            if (avatarUrl !== undefined)
                updateData.avatar_url = avatarUrl;
            if (bio !== undefined)
                updateData.bio = bio;
            const user = await User_1.default.update(userId, updateData);
            if (!user) {
                res.status(404).json({ error: 'User not found' });
                return;
            }
            res.json({ user: this.sanitizeUser(user) });
        }
        catch (error) {
            console.error('Update profile error:', error);
            res.status(500).json({ error: 'Failed to update profile' });
        }
    },
    async getUser(req, res) {
        try {
            const userId = parseInt(req.params.id);
            const user = await User_1.default.findById(userId);
            if (!user) {
                res.status(404).json({ error: 'User not found' });
                return;
            }
            res.json({ user: this.sanitizeUser(user) });
        }
        catch (error) {
            console.error('Get user error:', error);
            res.status(500).json({ error: 'Failed to get user' });
        }
    },
    async getUserByUsername(req, res) {
        try {
            const { username } = req.params;
            const user = await User_1.default.findByUsername(username);
            if (!user) {
                res.status(404).json({ error: 'User not found' });
                return;
            }
            res.json({ user: this.sanitizeUser(user) });
        }
        catch (error) {
            console.error('Get user by username error:', error);
            res.status(500).json({ error: 'Failed to get user' });
        }
    },
    async syncUser(req, res) {
        try {
            const { firebaseUid, username, email, displayName, avatarUrl } = req.body;
            if (!firebaseUid || !username || !email) {
                res.status(400).json({ error: 'Firebase UID, username, and email required' });
                return;
            }
            let user = await User_1.default.findByFirebaseUid(firebaseUid);
            if (!user) {
                user = await User_1.default.create({
                    firebase_uid: firebaseUid,
                    username,
                    email,
                    display_name: displayName,
                    avatar_url: avatarUrl,
                });
            }
            else {
                user = await User_1.default.update(user.id, {
                    username,
                    display_name: displayName,
                    avatar_url: avatarUrl,
                });
            }
            const token = (0, auth_1.generateToken)(user.id, firebaseUid);
            res.json({ user: this.sanitizeUser(user), token });
        }
        catch (error) {
            console.error('Sync user error:', error);
            res.status(500).json({ error: 'Failed to sync user' });
        }
    },
    sanitizeUser(user) {
        return {
            id: user.id,
            firebaseUid: user.firebase_uid,
            username: user.username,
            email: user.email,
            displayName: user.display_name,
            avatarUrl: user.avatar_url,
            bio: user.bio,
            onlineStatus: user.online_status,
            lastSeen: user.last_seen,
            createdAt: user.created_at,
        };
    },
};
exports.default = exports.UserController;
//# sourceMappingURL=userController.js.map