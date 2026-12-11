import { NextFunction, Response } from "express";
import { TypedAuthRequest } from "../../../utils/typed-request";
import { venueIdDTO } from "../venues.dto";
import operatorsSrv from "./operators.service";

/** Chi ha gestito richieste del locale (solo owner): nome ed email, per il filtro dello storico. */
export const operators = async (
  req: TypedAuthRequest<unknown, unknown, venueIdDTO>,
  res: Response,
  next: NextFunction,
) => {
  try {
    const found = await operatorsSrv.listByVenue(req.params.venueId);
    res.status(200).json({
      operators: found.map((o) => ({
        userId: o.userId,
        displayName: o.displayName,
        email: o.email,
        isMember: o.isMember,
      })),
    });
  } catch (err) {
    next(err);
  }
};
