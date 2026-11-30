import { CurrentSession } from "@/components/CurrentSession";
import { History } from "@/components/History";
import { useSession } from "@/SessionContext";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

export default function Training() {
  const { status } = useSession();
  return status === "idle" ? <History /> : <CurrentSession />;
}
