'use client';
import { AuthScreen } from '@/lib/auth-screen';

export default function Page() {
  return <AuthScreen role="buyer" title="Create your account" line="Pick your exact seat and keep your ticket on your phone." photo="/photos/echo.jpg" signup />;
}
