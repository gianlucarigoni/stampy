import { NextFunction, Request, Response } from "express";

export class OperatorNotFoundError extends Error {
  constructor() {
    super();
    this.message = "Operatore non trovato";
    this.name = "OperatorNotFound";
  }
}

export const operatorNotFoundHandler = (err: Error, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof OperatorNotFoundError) {
    res.status(404);
    res.json({
      error: err.name,
      message: err.message,
    });
  } else {
    next(err);
  }
};
