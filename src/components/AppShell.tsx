import { Outlet } from "react-router";
import Assistant from "./Assistant";

export default function AppShell() {
  return (
    <>
      <Outlet />
      <Assistant />
    </>
  );
}
