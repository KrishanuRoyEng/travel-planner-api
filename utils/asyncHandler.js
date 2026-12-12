// Wraps async controllers so we don't need try/catch in every function.
// Any rejected promise goes straight to the error middleware.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
