import { z } from "zod";

// A message is a key of `fieldErrors` in the texts, so that it can be said in both languages (see `useFieldError`).

export const PHONE_PATTERN = /^(?:\+?880|0)1[3-9]\d{8}$/;

export const juProfileSchema = z.object({
  phone: z.string().trim().regex(PHONE_PATTERN, "phone"),
  student_id: z.string().trim().min(1, "studentId").max(30, "tooLong"),
  registration_no: z.string().trim().min(1, "registrationNo").max(30, "tooLong"),
  hall_id: z.uuid("hall"),
  department_id: z.uuid("department"),
  session: z.string().min(1, "session"),
});
export type JuProfileValues = z.infer<typeof juProfileSchema>;

const email = z.email("email");
const newPassword = z.string().min(8, "passwordShort").max(128, "tooLong");

export const signupSchema = juProfileSchema.extend({
  email,
  password: newPassword,
  full_name: z.string().trim().min(2, "fullName").max(150, "tooLong"),
});
export type SignupFormValues = z.infer<typeof signupSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1, "password") });
export type LoginFormValues = z.infer<typeof loginSchema>;

export const emailSchema = z.object({ email });
export type EmailFormValues = z.infer<typeof emailSchema>;

export const newPasswordSchema = z.object({ password: newPassword });
export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>;
