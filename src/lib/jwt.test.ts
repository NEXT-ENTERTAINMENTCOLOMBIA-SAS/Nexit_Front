import { describe, expect, it } from "vitest";
import { decodeJwtRole } from "./jwt";

const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.firma`;

describe("decodeJwtRole", () => {
  it("lee user_role y, si no está, app_role", () => {
    expect(decodeJwtRole(token({ user_role: "admin" }))).toBe("admin");
    expect(decodeJwtRole(token({ app_role: "miembro" }))).toBe("miembro");
  });
  it("funciona con nombres con tildes en el token", () => {
    expect(decodeJwtRole(token({ user_role: "manager", name: "Iván Ñúñez" }))).toBe("manager");
  });
  it("con un token roto o sin rol devuelve null", () => {
    expect(decodeJwtRole("no-es-un-token")).toBeNull();
    expect(decodeJwtRole("a.%%%.c")).toBeNull();
    expect(decodeJwtRole(token({ sub: "1" }))).toBeNull();
  });
});
