import {
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  type Firestore,
  type DocumentSnapshot,
} from "firebase/firestore";
import {
  decodeRecord,
  RevisionConflict,
  payloadFor,
  type CloudPort,
  type CloudRecord,
} from "./cloud-sync";
import { parseSave } from "./game";
export function createCloudPort(db: Firestore, uid: string): CloudPort {
  const decode = (snap: DocumentSnapshot): CloudRecord | null => {
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data.schema !== 1 || typeof data.updatedAt?.toMillis !== "function")
      throw Error("cloud/invalid-document");
    return decodeRecord({
      revision: data.revision,
      payload: data.payload,
      updatedAt: data.updatedAt.toMillis(),
    });
  };
  const ref = doc(db, "users", uid, "saves", "main");
  return {
    read: async () => decode(await getDocFromServer(ref)),
    write: async (payload, expected) => {
      payload = payloadFor(parseSave(payload));
      try {
        return await runTransaction(db, async (tx) => {
          const current = decode(await tx.get(ref));
          if ((current?.revision ?? null) !== expected)
            throw new RevisionConflict(current);
          const revision = (expected ?? 0) + 1;
          if (!Number.isSafeInteger(revision))
            throw Error("cloud/revision-overflow");
          tx.set(ref, {
            schema: 1,
            revision,
            payload,
            updatedAt: serverTimestamp(),
          });
          return { revision, payload, updatedAt: Date.now() };
        });
      } catch (error) {
        // Strict revision rules can reject a racing write before the SDK retries
        // the optimistic transaction. Only report a conflict after a fresh,
        // authorized read confirms the expected revision is stale.
        if ((error as { code?: string })?.code === "permission-denied") {
          let latest: CloudRecord | null;
          try {
            latest = decode(await getDocFromServer(ref));
          } catch {
            throw error;
          }
          if ((latest?.revision ?? null) !== expected)
            throw new RevisionConflict(latest);
        }
        throw error;
      }
    },
  };
}
