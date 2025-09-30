export function errorMiddleware(err, req, res, next) {
    console.error(err);
    const code = err.status || 500;
    res.status(code).json({ error: err.code || "SERVER_ERROR", message: err.message || "Unexpected error" });
  }  