export interface User {
    id: number;
    firebase_uid: string;
    username: string;
    email: string;
    display_name?: string;
    avatar_url?: string;
    bio?: string;
    online_status: 'online' | 'offline' | 'away';
    last_seen: Date | null;
    created_at: Date;
    updated_at: Date;
}
export interface CreateUserData {
    firebase_uid: string;
    username: string;
    email: string;
    display_name?: string;
    avatar_url?: string;
    bio?: string;
}
export interface UpdateUserData {
    username?: string;
    display_name?: string;
    avatar_url?: string;
    bio?: string;
    online_status?: 'online' | 'offline' | 'away';
    last_seen?: Date;
}
export declare const UserModel: {
    create(data: CreateUserData): Promise<User>;
    findById(id: number): Promise<User | null>;
    findByFirebaseUid(firebaseUid: string): Promise<User | null>;
    findByUsername(username: string): Promise<User | null>;
    findByEmail(email: string): Promise<User | null>;
    update(id: number, data: UpdateUserData): Promise<User | null>;
    setOnlineStatus(userId: number, status: "online" | "offline" | "away"): Promise<void>;
    searchUsers(searchTerm: string, excludeUserId: number, limit?: number): Promise<User[]>;
    getOnlineUsers(userIds: number[]): Promise<User[]>;
};
export default UserModel;
//# sourceMappingURL=User.d.ts.map