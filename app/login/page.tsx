"use client";

import React, { FormEvent, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { FiAlertCircle, FiBox, FiEye, FiEyeOff, FiLayers, FiShield } from "react-icons/fi";

import CommonButton from "@/components/commonButton/CommonButton";
import CommonInputField from "@/components/commonInputField/CommonInputField";
import BrandLogo from "@/app/commonComponents/brandLogo/BrandLogo";

import type { RootState, AppDispatch } from "@/app/redux/store";

import { loginUser } from "@/app/redux/slices/loginSlice";

interface LoginForm {
    email: string;
    password: string;
}

interface LoginErrors {
    email?: string;
    password?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const highlights = [
    { icon: <FiBox />, text: "Manage products, variants and pricing" },
    { icon: <FiLayers />, text: "Track stock across every warehouse" },
    { icon: <FiShield />, text: "Control team access with roles" },
];

const Login = () => {
    const dispatch = useDispatch<AppDispatch>();
    const router = useRouter();
    const { loading, error, user } = useSelector(
        (state: RootState) => state.auth
    );

    const [formData, setFormData] = useState<LoginForm>({
        email: "",
        password: "",
    });

    const [errors, setErrors] = useState<LoginErrors>({});
    const [showPassword, setShowPassword] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    // Already signed in (session restored from storage): skip the form.
    useEffect(() => {
        if (user?.token) {
            router.replace("/dashboard");
        }
    }, [user?.token, router]);

    // Handle input changes
    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        // Remove validation error when user enters a value
        if (value.trim()) {
            setErrors((prev) => ({
                ...prev,
                [name]: "",
            }));
        }
    };

    // Validate form
    const validateForm = () => {
        const newErrors: LoginErrors = {};

        if (!formData.email.trim()) {
            newErrors.email = "Email is required";
        } else if (!EMAIL_PATTERN.test(formData.email.trim())) {
            newErrors.email = "Enter a valid email address";
        }

        if (!formData.password.trim()) {
            newErrors.password = "Password is required";
        }

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (
        e: FormEvent<HTMLFormElement>
    ) => {
        e.preventDefault();
        setSubmitted(true);

        const isValid = validateForm();

        if (!isValid) {
            return;
        }

        try {
            await dispatch(
                loginUser({
                    email: formData.email.trim(),
                    password: formData.password,
                })
            ).unwrap();

            // Login successful
            router.push("/dashboard");

        } catch (error) {
            // Login failed
            console.error("Login failed:", error);
        }
    };

    return (
        <div className="login-page">
            <aside className="login-brand-panel" aria-hidden="true">
                <BrandLogo tone="light" size="lg" framed />

                <div className="login-brand-copy">
                    <h2>Admin Console</h2>
                    <p>Everything you need to run the boutique, in one place.</p>
                </div>

                <ul className="login-highlights">
                    {highlights.map((item) => (
                        <li key={item.text}>
                            <span className="login-highlight-icon">{item.icon}</span>
                            {item.text}
                        </li>
                    ))}
                </ul>
            </aside>

            <main className="login-form-panel">
                <div className="login-card">
                    <div className="login-card-logo">
                        <BrandLogo tone="dark" size="md" framed />
                    </div>

                    <div className="login-card-heading">
                        <h1>Welcome back</h1>
                        <p>Sign in to your admin account to continue.</p>
                    </div>

                    {/* Only show the API error after a submit, not a stale one restored from storage. */}
                    {submitted && error && !loading && (
                        <div className="app-alert is-error" role="alert">
                            <FiAlertCircle size={18} />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate>

                        {/* Email */}
                        <CommonInputField
                            label="Email Address"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@company.com"
                            value={formData.email}
                            onChange={handleChange}
                            error={errors.email}
                            required
                            autoFocus
                        />

                        {/* Password */}
                        <div className="login-password">
                            <CommonInputField
                                label="Password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="current-password"
                                placeholder="Enter your password"
                                value={formData.password}
                                onChange={handleChange}
                                error={errors.password}
                                required
                            />
                            <button
                                type="button"
                                className="login-password-toggle"
                                onClick={() => setShowPassword((visible) => !visible)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                aria-pressed={showPassword}
                            >
                                {showPassword ? <FiEyeOff size={17} /> : <FiEye size={17} />}
                            </button>
                        </div>

                        {/* Submit */}
                        <CommonButton
                            type="submit"
                            className="w-100 login-button"
                            disabled={loading}
                        >
                            {loading ? "Signing in..." : "Sign In"}
                        </CommonButton>

                    </form>

                    <p className="login-footer">
                        &copy; {new Date().getFullYear()} StyleVora. All rights reserved.
                    </p>
                </div>
            </main>
        </div>
    );
};

export default Login;
