import { createContext, useContext } from "react";

export const SubjectsContext = createContext(undefined);

export function useSubjects() {
  const context = useContext(SubjectsContext);
  if (context === undefined) {
    throw new Error("useSubjects must be used within a SubjectsProvider");
  }
  return context;
}
