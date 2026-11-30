import { CurrentSession } from "@/components/CurrentSession";
import { History } from "@/components/History";
import { useSession } from "@/SessionContext";

export default function Training() {
  const { status } = useSession();
  return status === "idle" ? <History /> : <CurrentSession />;
}
