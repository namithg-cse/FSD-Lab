import { z } from "zod";

const DIETS = ["vegan", "vegetarian", "pescatarian", "mixed", "meat_heavy"];

// A non-negative number with a sane upper bound (per month).
const amount = (max, label) =>
  z
    .number({
      required_error: `${label} is required`,
      invalid_type_error: `${label} must be a number`,
    })
    .min(0, `${label} cannot be negative`)
    .max(max, `${label} looks too high (max ${max})`);

// Optional fields default to 0 so partial inputs still work.
const optionalAmount = (max, label) => amount(max, label).default(0);

const kmSchema = z
  .object({
    car: optionalAmount(100000, "Car km"),
    bike: optionalAmount(100000, "Bike km"),
    bus: optionalAmount(100000, "Bus km"),
    rail: optionalAmount(100000, "Rail km"),
    flight: optionalAmount(50000, "Flight km"),
  })
  .strict() // reject typos like "flights" instead of silently treating them as 0
  .default({});

export const calcInputSchema = z
  .object({
    kwh: optionalAmount(100000, "Electricity (kWh)"),
    diet: z.enum(DIETS, {
      errorMap: () => ({ message: `Diet must be one of: ${DIETS.join(", ")}` }),
    }),
    km: kmSchema,
    lpgKg: optionalAmount(1000, "LPG (kg)"),
    wasteKg: optionalAmount(5000, "Waste (kg)"),
  })
  .strict(); // remove .strict() if the frontend sends extra fields you don't want to reject

// Express middleware: validates req.body, replaces it with the cleaned data,
// or responds 400 with a readable list of problems.
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: "Invalid input",
        details: result.error.issues.map((i) => ({
          field: i.path.join(".") || "(body)",
          message: i.message,
        })),
      });
    }
    req.body = result.data; // defaults applied, unknown values stripped/validated
    next();
  };
}