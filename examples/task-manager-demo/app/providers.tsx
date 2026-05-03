"use client";

import { AgentProvider, AgentBubble } from "@wisp/react";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AgentProvider endpoint="/api/agent" storage="localStorage" sessionId="demo-thread">
      {children}
      <AgentBubble label="Ask the task agent" />
    </AgentProvider>
  );
}
