import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Loader2 } from "lucide-react";

// Schema for Login
const loginSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(1, "Password is required"),
});

// Schema for Signup
const signupSchema = z.object({
    email: z.string().email("Invalid email address"),
    fullName: z.string().min(2, "Full name must be at least 2 characters"),
    password: z.string().min(6, "Password must be at least 6 characters"),
});

const forgotSchema = z.object({
    email: z.string().email("Invalid email address"),
});

export default function AuthPage() {
    const { login, signup, requestPasswordReset } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const [view, setView] = useState<"auth" | "forgot">("auth");
    const [resetSentTo, setResetSentTo] = useState<string | null>(null);

    // Login Form
    const loginForm = useForm<z.infer<typeof loginSchema>>({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: "", password: "" },
    });

    // Signup Form
    const signupForm = useForm<z.infer<typeof signupSchema>>({
        resolver: zodResolver(signupSchema),
        defaultValues: { email: "", fullName: "", password: "" },
    });

    const forgotForm = useForm<z.infer<typeof forgotSchema>>({
        resolver: zodResolver(forgotSchema),
        defaultValues: { email: "" },
    });

    async function onLogin(data: z.infer<typeof loginSchema>) {
        setIsLoading(true);
        try {
            await login(data.email, data.password);
        } catch (error) {
            // Error handled by context toaster
        } finally {
            setIsLoading(false);
        }
    }

    function openForgotPassword() {
        forgotForm.reset({ email: loginForm.getValues("email") });
        setResetSentTo(null);
        setView("forgot");
    }

    async function onForgotPassword(data: z.infer<typeof forgotSchema>) {
        setIsLoading(true);
        try {
            await requestPasswordReset(data.email);
            setResetSentTo(data.email);
        } catch {
            // Error handled by context toaster
        } finally {
            setIsLoading(false);
        }
    }

    async function onSignup(data: z.infer<typeof signupSchema>) {
        setIsLoading(true);
        try {
            await signup(data.email, data.password, data.fullName);
        } catch (error) {
            // Error handled by context toaster
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div className="flex items-center justify-center min-h-screen bg-background p-4">
            <Card className="w-full max-w-md border-border/40 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
                <CardHeader className="space-y-1">
                    <CardTitle className="text-2xl font-bold tracking-tight text-center">
                        {view === "forgot" ? "Reset your password" : "Welcome to StackVault"}
                    </CardTitle>
                    <CardDescription className="text-center">
                        {view === "forgot"
                            ? resetSentTo
                                ? "Check your inbox for a link to choose a new password."
                                : "Enter your email and we will send you a link to choose a new password."
                            : "Manage your stack, track expenses, and battle with friends."}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {view === "forgot" ? (
                        resetSentTo ? (
                            <div className="space-y-4">
                                <p className="text-sm text-muted-foreground text-center">
                                    If an account exists for {resetSentTo}, we sent a link to reset your password. Check your inbox and spam folder.
                                </p>
                                <Button
                                    className="w-full"
                                    variant="outline"
                                    type="button"
                                    onClick={() => {
                                        setResetSentTo(null);
                                        setView("auth");
                                    }}
                                >
                                    Back to sign in
                                </Button>
                            </div>
                        ) : (
                            <Form {...forgotForm}>
                                <form onSubmit={forgotForm.handleSubmit(onForgotPassword)} className="space-y-4">
                                    <FormField
                                        control={forgotForm.control}
                                        name="email"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Email</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="name@example.com" autoComplete="email" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <Button className="w-full" type="submit" disabled={isLoading}>
                                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        Send reset link
                                    </Button>
                                    <Button
                                        className="w-full"
                                        variant="ghost"
                                        type="button"
                                        onClick={() => setView("auth")}
                                    >
                                        Back to sign in
                                    </Button>
                                </form>
                            </Form>
                        )
                    ) : (
                    <Tabs defaultValue="login" className="w-full">
                        <TabsList className="grid w-full grid-cols-2 mb-4">
                            <TabsTrigger value="login">Login</TabsTrigger>
                            <TabsTrigger value="signup">Sign Up</TabsTrigger>
                        </TabsList>

                        <TabsContent value="login">
                            <Form {...loginForm}>
                                <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                                    <FormField
                                        control={loginForm.control}
                                        name="email"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Email</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="name@example.com" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={loginForm.control}
                                        name="password"
                                        render={({ field }) => (
                                            <FormItem>
                                                <div className="flex items-center justify-between">
                                                    <FormLabel>Password</FormLabel>
                                                    <Button
                                                        type="button"
                                                        variant="link"
                                                        className="h-auto p-0 text-sm font-normal"
                                                        onClick={openForgotPassword}
                                                    >
                                                        Forgot password?
                                                    </Button>
                                                </div>
                                                <FormControl>
                                                    <Input type="password" autoComplete="current-password" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <Button className="w-full" type="submit" disabled={isLoading}>
                                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        Sign In
                                    </Button>
                                </form>
                            </Form>
                        </TabsContent>

                        <TabsContent value="signup">
                            <Form {...signupForm}>
                                <form onSubmit={signupForm.handleSubmit(onSignup)} className="space-y-4">
                                    <FormField
                                        control={signupForm.control}
                                        name="fullName"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Full Name</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="John Doe" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={signupForm.control}
                                        name="email"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Email</FormLabel>
                                                <FormControl>
                                                    <Input placeholder="name@example.com" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <FormField
                                        control={signupForm.control}
                                        name="password"
                                        render={({ field }) => (
                                            <FormItem>
                                                <FormLabel>Password</FormLabel>
                                                <FormControl>
                                                    <Input type="password" {...field} />
                                                </FormControl>
                                                <FormMessage />
                                            </FormItem>
                                        )}
                                    />
                                    <Button className="w-full" type="submit" disabled={isLoading}>
                                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                        Create Account
                                    </Button>
                                </form>
                            </Form>
                        </TabsContent>
                    </Tabs>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
