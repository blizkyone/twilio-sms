import {
  SignedIn,
  SignedOut,
  SignInButton,
  SignOutButton,
  UserButton,
  useUser,
} from "@clerk/clerk-react";

interface AuthWrapperProps {
  children: React.ReactNode;
}

/**
 * Component shown when user is signed in but not approved
 */
function PermissionRequired() {
  const { user } = useUser();

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
        <div className="text-6xl mb-6">🔒</div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">
          Permission Required
        </h1>
        <p className="text-gray-600 mb-4">
          Hello{" "}
          <span className="font-medium">
            {user?.firstName || user?.emailAddresses[0]?.emailAddress}
          </span>
          !
        </p>
        <p className="text-gray-600 mb-6">
          Your account is not yet approved to use this application. Please
          contact an administrator to request access.
        </p>
        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <p className="text-sm text-gray-500">
            Your email:{" "}
            <span className="font-medium text-gray-700">
              {user?.emailAddresses[0]?.emailAddress}
            </span>
          </p>
        </div>
        <SignOutButton>
          <button className="w-full bg-gray-200 text-gray-700 py-3 px-6 rounded-lg font-medium hover:bg-gray-300 transition-colors">
            Sign Out
          </button>
        </SignOutButton>
      </div>
    </div>
  );
}

/**
 * Component that checks if user is approved via public metadata
 */
function ApprovedUserOnly({ children }: { children: React.ReactNode }) {
  const { user, isLoaded } = useUser();

  // Wait for user data to load
  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  // Debug: log metadata to console
  console.log("User public metadata:", user?.publicMetadata);
  console.log("Approved value:", user?.publicMetadata?.approved);
  console.log("Type of approved:", typeof user?.publicMetadata?.approved);

  // Check if user is approved in public metadata
  // Handle both boolean true and string "true"
  const approvedValue = user?.publicMetadata?.approved;
  const isApproved = approvedValue === true || approvedValue === "true";

  if (!isApproved) {
    return <PermissionRequired />;
  }

  return <>{children}</>;
}

export function AuthWrapper({ children }: AuthWrapperProps) {
  // Check if Clerk is configured
  const isClerkConfigured =
    !!(window as any).__clerk_frontend_api ||
    import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

  if (!isClerkConfigured) {
    // No auth configured - show app directly
    return <>{children}</>;
  }

  return (
    <>
      <SignedIn>
        <ApprovedUserOnly>{children}</ApprovedUserOnly>
      </SignedIn>
      <SignedOut>
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
            <div className="text-6xl mb-6">📱</div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              Twilio SMS Sender
            </h1>
            <p className="text-gray-600 mb-6">
              Sign in to access the SMS sending dashboard
            </p>
            <SignInButton mode="modal">
              <button className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-blue-700 transition-colors">
                Sign In
              </button>
            </SignInButton>
          </div>
        </div>
      </SignedOut>
    </>
  );
}

export function UserMenu() {
  const isClerkConfigured =
    !!(window as any).__clerk_frontend_api ||
    import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

  if (!isClerkConfigured) {
    return null;
  }

  return (
    <SignedIn>
      <UserButton
        appearance={{
          elements: {
            avatarBox: "w-10 h-10",
          },
        }}
      />
    </SignedIn>
  );
}
