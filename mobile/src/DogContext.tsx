import { createContext, type ReactNode, useContext, useEffect, useState } from "react";

import { getDog } from "./api";
import type { Dog } from "./types";

interface DogValue {
  /** Null until the first answer. */
  dog: Dog | null;
  /** The dog's short name for sentences, "Your dog" until it is known. */
  name: string;
  /** After a save on the Profile screen, so every screen shows the new profile at once. */
  setDog: (dog: Dog) => void;
}

const DogContext = createContext<DogValue | null>(null);

/** One copy of the dog's profile for the whole app. */
export function DogProvider({ children }: { children: ReactNode }) {
  const [dog, setDog] = useState<Dog | null>(null);
  useEffect(() => {
    let current = true;
    getDog().then((loaded) => {
      // A save made while this was loading wins.
      if (current) setDog((saved) => saved ?? loaded);
    });
    return () => {
      current = false;
    };
  }, []);
  return (
    <DogContext.Provider value={{ dog, name: dog?.name ?? "Your dog", setDog }}>
      {children}
    </DogContext.Provider>
  );
}

export function useDog(): DogValue {
  const value = useContext(DogContext);
  if (!value) throw new Error("useDog needs a DogProvider around it");
  return value;
}
