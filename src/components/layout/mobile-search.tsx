"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { GlobalSearch } from "./global-search";

export function MobileSearch() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="検索">
          <Search className="size-5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="top-20 translate-y-0">
        <DialogTitle>作品を検索</DialogTitle>
        <GlobalSearch autoFocus onSubmitted={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
