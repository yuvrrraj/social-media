import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import UserModel from '../models/User';
import { generateToken } from '../middleware/auth';

export const UserController = {
  async getProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const user = await UserModel.findById(userId);
      
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({ user: this.sanitizeUser(user) });
    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json({ error: 'Failed to get profile' });
    }
  },

  async updateProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { username, displayName, avatarUrl, bio } = req.body;

      const updateData: any = {};
      if (username !== undefined) updateData.username = username;
      if (displayName !== undefined) updateData.display_name = displayName;
      if (avatarUrl !== undefined) updateData.avatar_url = avatarUrl;
      if (bio !== undefined) updateData.bio = bio;

      const user = await UserModel.update(userId, updateData);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({ user: this.sanitizeUser(user) });
    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  },

  async getUser(req: AuthRequest, res: Response): Promise<void> {
    try {
      const userId = parseInt(req.params.id);
      const user = await UserModel.findById(userId);
      
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({ user: this.sanitizeUser(user) });
    } catch (error) {
      console.error('Get user error:', error);
      res.status(500).json({ error: 'Failed to get user' });
    }
  },

  async getUserByUsername(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { username } = req.params;
      const user = await UserModel.findByUsername(username);
      
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.json({ user: this.sanitizeUser(user) });
    } catch (error) {
      console.error('Get user by username error:', error);
      res.status(500).json({ error: 'Failed to get user' });
    }
  },

  async syncUser(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { firebaseUid, username, email, displayName, avatarUrl } = req.body;

      if (!firebaseUid || !username || !email) {
        res.status(400).json({ error: 'Firebase UID, username, and email required' });
        return;
      }

      let user = await UserModel.findByFirebaseUid(firebaseUid);
      
      if (!user) {
        user = await UserModel.create({
          firebase_uid: firebaseUid,
          username,
          email,
          display_name: displayName,
          avatar_url: avatarUrl,
        });
      } else {
        user = await UserModel.update(user.id, {
          username,
          display_name: displayName,
          avatar_url: avatarUrl,
        });
      }

      const token = generateToken(user!.id, firebaseUid);
      res.json({ user: this.sanitizeUser(user!), token });
    } catch (error) {
      console.error('Sync user error:', error);
      res.status(500).json({ error: 'Failed to sync user' });
    }
  },

  sanitizeUser(user: any): any {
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

export default UserController;