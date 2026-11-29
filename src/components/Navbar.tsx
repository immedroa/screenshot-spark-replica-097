import { ArrowDownToLine, PlayCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

interface NavbarProps {
  walletConnected: boolean;
  walletAddress?: string | null;
  solBalance?: number;
  usdcBalance?: number;
  onLoadSample: () => void;
  onOpenWallet: () => void;
  onStartTour: () => void;
}

function truncateAddress(address: string) {
  if (address.length <= 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

const navigation = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Live demo", href: "#demo" },
  { label: "Audit history", href: "#audit-history" },
  { label: "On-chain proof", href: "#proof" },
];

export function Navbar({
  walletConnected,
  walletAddress,
  solBalance = 0,
  usdcBalance = 0,
  onLoadSample,
  onOpenWallet,
  onStartTour,
}: NavbarProps) {
  return (
    <header className="site-header">
      <div className="nav-bar">
        <a className="brand-lockup" href="#top" aria-label="VeriGrant x402 home">
          <span className="brand-mark" aria-hidden="true">
            <img
              src="/verigrant-icon.jpg"
              alt="VeriGrant"
              className="h-full w-full rounded-full object-cover"
            />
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
          <Button variant="outline" className="nav-sample nav-tour" onClick={onStartTour}>
            <PlayCircle size={15} strokeWidth={2.4} aria-hidden="true" />
            <span>Demo tour</span>
          </Button>
          <Button variant="outline" className="nav-sample hidden md:inline-flex" onClick={onLoadSample}>
            <ArrowDownToLine size={15} aria-hidden="true" />
            <span>Load sample URL</span>
          </Button>
          <Button className="nav-wallet" onClick={onOpenWallet} data-tour="wallet-btn">
            {walletConnected && walletAddress ? (
              <>
                <span>{truncateAddress(walletAddress)}</span>
                <span className="hidden sm:inline">
                  {` · ${solBalance.toFixed(2)} SOL · ${usdcBalance.toFixed(2)} USDC`}
                </span>
              </>
            ) : (
              "Connect wallet"
            )}
          </Button>
        </div>
      </div>
    </header>
  );
}