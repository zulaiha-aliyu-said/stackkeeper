import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/contexts/AuthContext";
import { clearStoredPasswordRecovery } from "@/integrations/supabase/client";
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

const schema = z
    .object({
        password: z.string().min(6, "Password must be at least 6 characters"),
        confirmPassword: z.string().min(1, "Confirm your password"),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: "Passwords do not match",
        path: ["confirmPassword"],
    });

export default function ResetPassword() {
    const { session, isReady, isPasswordRecovery, updatePassword } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const canReset = isReady && isPasswordRecovery && !!session;
    const linkExpired = isReady && isPasswordRecovery && !session;

    useEffect(() => {
        if (linkExpired) {
            clearStoredPasswordRecovery();
        }
    }, [linkExpired]);

    const form = useForm<z.infer<typeof schema>>({
        resolver: zodResolver(schema),
        defaultValues: { password: "", confirmPassword: "" },
    });

    async function onSubmit(data: z.infer<typeof schema>) {
        setIsLoading(true);
        try {
            await updatePassword(data.password);
        } catch {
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
                        Choose a new password
                    </CardTitle>
                    <CardDescription className="text-center">
                        {!isReady
                            ? "Checking your reset link..."
                            : canReset
                              ? "Enter a new password for your StackVault account."
                              : linkExpired
                                ? "This reset link is invalid or has expired."
                                : "Open the reset link from your email to choose a new password."}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {!isReady && (
                        <div className="flex justify-center py-6">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    )}

                    {canReset && (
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
                                <Button className="w-full" type="submit" disabled={isLoading}>
                                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Update password
                                </Button>
                            </form>
                        </Form>
                    )}

                    {isReady && !canReset && (
                        <Button className="w-full" asChild>
                            <Link to="/auth?reset=1">Request a new link</Link>
                        </Button>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
