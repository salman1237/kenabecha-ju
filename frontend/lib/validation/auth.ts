import { z } from "zod";

// A message is a key of `fieldErrors` in the texts, so that it can be said in both languages (see `useFieldError`).

export const PHONE_PATTERN = /^(?:\+?880|0)1[3-9]\d{8}$/;

/** JU begins every email that it gives to a student with the registration number. Such an email says who they are. */
export const isJuEmail = (email: string) => /^20\d{9}[^@]*@juniv\.edu$/i.test(email.trim());

/** For people without a JU email. The session is only asked when their number does not tell it. */
export const juProfileSchema = z.object({
  phone: z.string().trim().regex(PHONE_PATTERN, "phone"),
  registration_no: z.string().trim().min(1, "registrationNo").max(30, "tooLong"),
  hall_id: z.uuid("hall"),
  department_id: z.uuid("department"),
  session: z.string(),
});
export type JuProfileValues = z.infer<typeof juProfileSchema>;

const notAsked = { registration_no: z.string(), hall_id: z.string(), department_id: z.string() };
/** For JU Verified people: buyers call them, so a phone number is all that is missing. */
export const phoneOnlySchema = juProfileSchema.extend(notAsked);
/** The same, when their number does not tell the department either. */
export const phoneAndDepartmentSchema = phoneOnlySchema.extend({ department_id: juProfileSchema.shape.department_id });

/** The server takes a field that is not there, but not an empty one. */
export function filledIn<T extends Record<string, string>>(values: T) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value)) as Partial<T>;
}

const email = z.email("email");
const newPassword = z.string().min(8, "passwordShort").max(128, "tooLong");

export const signupSchema = juProfileSchema.extend({
  // A JU email without the number is a typing error: the code would never arrive.
  email: email.refine((value) => !/@juniv\.edu$/i.test(value) || isJuEmail(value), "juEmail"),
  password: newPassword,
  full_name: z.string().trim().min(2, "fullName").max(150, "tooLong"),
});
export type SignupFormValues = z.infer<typeof signupSchema>;
export const juSignupSchema = signupSchema.extend(notAsked);

export const loginSchema = z.object({ email, password: z.string().min(1, "password") });
export type LoginFormValues = z.infer<typeof loginSchema>;

export const emailSchema = z.object({ email });
export type EmailFormValues = z.infer<typeof emailSchema>;

export const newPasswordSchema = z.object({ password: newPassword });
export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>;
