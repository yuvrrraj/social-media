import SocketService from './socket/socketService';
declare const app: import("express-serve-static-core").Express;
declare const httpServer: import("http").Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse>;
declare const socketService: SocketService;
export { app, httpServer, socketService };
//# sourceMappingURL=index.d.ts.map