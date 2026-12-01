import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { Loader2 } from "lucide-react";

const resetSchema = z
    .object({
        password: z.string().min(6, "Password must be at least 6 characters"),
        confirmPassword: z.string().min(1, "Confirm your password"),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: "Passwords do not match",
        path: ["confirmPassword"],
    });

function readLinkError(): string | null {
    if (typeof window === "undefined") return null;
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const search = new URLSearchParams(window.location.search);
    const description = hash.get("error_description") || search.get("error_description");
    const code = hash.get("error_code") || search.get("error_code") || hash.get("error") || search.get("error");
    if (description) return description.replace(/\+/g, " ");
    if (code) return "This reset link is invalid or has expired.";
    return null;
}

export default function ResetPassword() {
    const { user, isReady, isLoading: authLoading, updatePassword } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [linkError, setLinkError] = useState(readLinkError);

    useEffect(() => {
        const syncLinkError = () => setLinkError(readLinkError());
        window.addEventListener("hashchange", syncLinkError);
        return () => window.removeEventListener("hashchange", syncLinkError);
    }, []);

    useEffect(() => {
        if (!isReady || authLoading) return;
        if (!user || linkError) {
            sessionStorage.removeItem("sv_password_recovery");
        }
    }, [isReady, authLoading, user, linkError]);

    const form = useForm<z.infer<typeof resetSchema>>({
        resolver: zodResolver(resetSchema),
        defaultValues: { password: "", confirmPassword: "" },
    });

    async function onSubmit(data: z.infer<typeof resetSchema>) {
        setIsSubmitting(true);
        try {
            await updatePassword(data.password);
        } catch {
            // Error handled by context toaster
        } finally {
            setIsSubmitting(false);
        }
    }

    if (!isReady || authLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
                <div className="flex flex-col items-center gap-3">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                    <p className="text-muted-foreground text-sm">Loading...</p>
                </div>
            </div>
        );
    }

    const canReset = !!user && !linkError;

    return (
        <div className="flex items-center justify-center min-h-screen bg-background p-4">
            <Card className="w-full max-w-md border-border/40 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
                <CardHeader className="space-y-1">
                    <CardTitle className="text-2xl font-bold tracking-tight text-center">
                        {canReset ? "Choose a new password" : linkError ? "Reset link not valid" : "Reset your password"}
                    </CardTitle>
                    <CardDescription className="text-center">
                        {canReset
                            ? "Enter a new password for your StackVault account."
                            : linkError || "Open the reset link from your email, or request a new one from the login page."}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {canReset ? (
                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                                <FormField
                                    control={form.control}
                                    name="password"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>New password</FormLabel>
                                            <FormControl>
                                                <Input type="password" autoComplete="new-password" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="confirmPassword"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Confirm password</FormLabel>
                                            <FormControl>
                                                <Input type="password" autoComplete="new-password" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <Button className="w-full" type="submit" disabled={isSubmitting}>
                                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Update password
                                </Button>
                            </form>
                        </Form>
                    ) : (
                        <Button className="w-full" asChild>
                            <Link to="/auth">Back to login</Link>
                        </Button>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
