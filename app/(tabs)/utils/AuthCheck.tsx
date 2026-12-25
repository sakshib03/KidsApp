import { useEffect } from "react";
import { useRouter } from "expo-router";
import { clearStoredAuth, hasValidStoredSession } from "./authenticatedFetch";

export default function AuthCheck(){
  const router = useRouter();

  useEffect(() => {
    const checkAuthStatus = async () => {
    try {
      // Small delay to avoid race condition
      await new Promise((res) => setTimeout(res, 150));

      const session = await hasValidStoredSession();

      if (session) {
        // Auto-redirect based on user type
        if (session.userType === "child") {
          router.replace("/(tabs)/components/chatbot");
        } else if (session.userType === "parent") {
          router.replace("/(tabs)/components/dashboard");
        }
      } else {
        // Token expired or invalid, clear storage and stay on login
        await clearStoredAuth();
      }
    } catch (error) {
      console.error("Error checking auth status:", error);
    }
    };

    checkAuthStatus();
  }, [router]);
  return null;
};
