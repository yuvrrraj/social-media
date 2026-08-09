import mysql from 'mysql2/promise';
declare const pool: mysql.Pool;
export declare const query: (sql: string, params?: any[]) => Promise<any[]>;
export declare const queryOne: (sql: string, params?: any[]) => Promise<any | null>;
export declare const execute: (sql: string, params?: any[]) => Promise<mysql.ResultSetHeader>;
export declare const transaction: <T>(callback: (connection: mysql.PoolConnection) => Promise<T>) => Promise<T>;
export declare const testConnection: () => Promise<boolean>;
export declare const closePool: () => Promise<void>;
export default pool;
//# sourceMappingURL=database.d.ts.map