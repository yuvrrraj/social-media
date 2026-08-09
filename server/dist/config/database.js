"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.closePool = exports.testConnection = exports.transaction = exports.execute = exports.queryOne = exports.query = void 0;
const promise_1 = __importDefault(require("mysql2/promise"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const pool = promise_1.default.createPool({
    host: process.env.MYSQL_HOST || 'localhost',
    port: parseInt(process.env.MYSQL_PORT || '3306'),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'social_media_messaging',
    waitForConnections: true,
    connectionLimit: 20,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    timezone: '+00:00',
    charset: 'utf8mb4',
});
// Handle pool errors
process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason);
});
const query = async (sql, params) => {
    const [rows] = await pool.execute(sql, params);
    return rows;
};
exports.query = query;
const queryOne = async (sql, params) => {
    const [rows] = await pool.execute(sql, params);
    return rows[0] || null;
};
exports.queryOne = queryOne;
const execute = async (sql, params) => {
    const [result] = await pool.execute(sql, params);
    return result;
};
exports.execute = execute;
const transaction = async (callback) => {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const result = await callback(connection);
        await connection.commit();
        return result;
    }
    catch (error) {
        await connection.rollback();
        throw error;
    }
    finally {
        connection.release();
    }
};
exports.transaction = transaction;
const testConnection = async () => {
    try {
        await pool.execute('SELECT 1');
        console.log('MySQL connection successful');
        return true;
    }
    catch (error) {
        console.error('MySQL connection failed:', error);
        return false;
    }
};
exports.testConnection = testConnection;
const closePool = async () => {
    await pool.end();
};
exports.closePool = closePool;
exports.default = pool;
//# sourceMappingURL=database.js.map