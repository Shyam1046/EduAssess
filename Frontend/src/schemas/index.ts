import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Enter your username").max(100, "Username is too long"),
  password: z.string().min(1, "Enter your password").max(200, "Password is too long"),
  remember: z.boolean(),
});
export type LoginForm = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  username: z.string().trim().min(3, "Username must be at least 3 characters").max(50, "Username must be 50 characters or fewer"),
  fullName: z.string().trim().max(120, "Full name must be 120 characters or fewer").optional().or(z.literal("")),
  email: z.string().trim().email("Enter a valid email address").max(120, "Email is too long").optional().or(z.literal("")),
  password: z.string().min(4, "Password must be at least 4 characters").max(200, "Password is too long"),
});
export type RegisterForm = z.infer<typeof registerSchema>;

const positiveInt = (label: string, max: number) =>
  z
    .number({ error: `${label} is required` })
    .int(`${label} must be a whole number`)
    .positive(`${label} must be greater than zero`)
    .max(max, `${label} can't exceed ${max.toLocaleString()}`);

export const examSchema = z.object({
  title: z.string().trim().min(1, "Examination title is required").max(200, "Keep the title under 200 characters"),
  // Java Integer. Upper bounds are sensible UI limits, not backend constraints.
  duration: positiveInt("Duration", 1440),
  totalMarks: positiveInt("Total marks", 100000),
});
export type ExamForm = z.infer<typeof examSchema>;

const optionText = (k: string) => z.string().trim().min(1, `Option ${k} is required`).max(255, `Option ${k} must be 255 characters or fewer`);

export const questionSchema = z
  .object({
    questionText: z.string().trim().min(5, "Question text must be at least 5 characters").max(5000, "Question text is too long"),
    // Option columns are VARCHAR(255) by Hibernate default.
    optionA: optionText("A"),
    optionB: optionText("B"),
    optionC: optionText("C"),
    optionD: optionText("D"),
    correctAnswer: z.enum(["A", "B", "C", "D"], { error: "Select the correct answer" }),
    marks: positiveInt("Marks", 1000),
  })
  .superRefine((v, ctx) => {
    const opts = [v.optionA, v.optionB, v.optionC, v.optionD].map((s) => s.trim().toLowerCase());
    opts.forEach((o, i) => {
      if (o && opts.indexOf(o) !== i) ctx.addIssue({ code: "custom", path: [`option${"ABCD"[i]}`], message: "Options must be different from each other" });
    });
  });
export type QuestionForm = z.infer<typeof questionSchema>;
