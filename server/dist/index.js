"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.socketService = exports.httpServer = exports.app = void 0;
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const config_1 = __importDefault(require("./config"));
const api_1 = __importDefault(require("./routes/api"));
const socketService_1 = __importDefault(require("./socket/socketService"));
const database_1 = require("./config/database");
dotenv_1.default.config();
const app = (0, express_1.default)();
exports.app = app;
const httpServer = (0, http_1.createServer)(app);
exports.httpServer = httpServer;
// Security headers for Firebase auth popups
app.use((req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    next();
});
// Middleware
app.use((0, cors_1.default)({
    origin: config_1.default.socket.corsOrigin,
    credentials: true,
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// API routes
app.use('/api', api_1.default);
// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});
// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error' });
});
// Initialize Socket.IO
const socketService = new socketService_1.default(httpServer);
exports.socketService = socketService;
// Start server
const startServer = async () => {
    // Test database connection
    const dbConnected = await (0, database_1.testConnection)();
    if (!dbConnected) {
        console.error('Failed to connect to database. Exiting...');
        process.exit(1);
    }
    httpServer.listen(config_1.default.port, () => {
        console.log(`🚀 Server running on port ${config_1.default.port}`);
        console.log(`📡 Socket.IO server ready`);
        console.log(`🌐 Environment: ${config_1.default.nodeEnv}`);
    });
};
// Graceful shutdown
const shutdown = async () => {
    console.log('Shutting down server...');
    httpServer.close(() => {
        console.log('HTTP server closed');
        process.exit(0);
    });
    // Force close after 10 seconds
    setTimeout(() => {
        console.error('Forced shutdown');
        process.exit(1);
    }, 10000);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
startServer();
//# sourceMappingURL=index.js.map