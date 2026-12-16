import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// Sin `globals: true`, Testing Library no desmonta solo lo que pintó cada prueba: se hace aquí para
// que una prueba nunca vea los botones de la anterior.
afterEach(async () => {
  if (typeof document === "undefined") return;
  const { cleanup } = await import("@testing-library/react");
  cleanup();
});
