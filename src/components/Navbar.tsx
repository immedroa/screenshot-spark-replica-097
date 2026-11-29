import { ArrowDownToLine, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";

interface NavbarProps {
  walletConnected: boolean;
  onLoadSample: () => void;
  onOpenWallet: () => void;
}

const navigation = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Live demo", href: "#demo" },
  { label: "Audit history", href: "#audit-history" },
  { label: "On-chain proof", href: "#proof" },
];

export function Navbar({ walletConnected, onLoadSample, onOpenWallet }: NavbarProps) {
  return (
    <header className="site-header">
      <div className="nav-bar">
        <a className="brand-lockup" href="#top" aria-label="VeriGrant x402 home">
          <span className="brand-mark" aria-hidden="true">
            <ShieldCheck size={19} strokeWidth={2.2} />
          </span>
          <span className="brand-name">VeriGrant</span>
          <span className="brand-protocol">x402</span>
        </a>

        <nav className="nav-links" aria-label="Main navigation">
          {navigation.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <Button variant="outline" className="nav-sample" onClick={onLoadSample}>
            <ArrowDownToLine size={15} aria-hidden="true" />
            <span>Load sample URL</span>
          </Button>
          <Button className="nav-wallet" onClick={onOpenWallet}>
            {walletConnected ? "7xK9…4mP2 · 12.50 USDC" : "Connect wallet"}
          </Button>
        </div>
      </div>
    </header>
  );
}