import { ArrowUpRight, Building2, FileSpreadsheet, FileText, Presentation, Upload, X } from "lucide-react";
import { useRef, type ChangeEvent, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  X402_FEE_USDC,
  type ApplicantProfile,
  type UploadedDocument,
} from "@/lib/mockAgent";

interface ApplicantProfileModalProps {
  open: boolean;
  provider: "x402_direct" | "pollar";
  profile: ApplicantProfile;
  onChange: (next: ApplicantProfile) => void;
  onClose: () => void;
  onConfirm: () => void;
}

function inferFileType(filename: string): "PDF" | "PPTX" | "XLSX" {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".csv")) return "XLSX";
  if (lower.endsWith(".ppt") || lower.endsWith(".pptx")) return "PPTX";
  return "PDF";
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function FileBadge({ fileType }: { fileType: UploadedDocument["fileType"] }) {
  if (fileType === "PPTX") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-700 ring-1 ring-amber-600/20">
        <Presentation size={11} aria-hidden="true" />
        PPTX
      </span>
    );
  }
  if (fileType === "XLSX") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-600/20">
        <FileSpreadsheet size={11} aria-hidden="true" />
        XLSX
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D91E2A] ring-1 ring-[#D91E2A]/20">
      <FileText size={11} aria-hidden="true" />
      PDF
    </span>
  );
}

export function ApplicantProfileModal({
  open,
  provider,
  profile,
  onChange,
  onClose,
  onConfirm,
}: ApplicantProfileModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onConfirm();
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const added: UploadedDocument[] = Array.from(files).map((file, idx) => ({
      id: `doc-user-${Date.now()}-${idx}`,
      name: file.name,
      fileType: inferFileType(file.name),
      category: "Uploaded dossier",
      sizeLabel: formatSize(file.size),
    }));
    onChange({
      ...profile,
      documents: [...profile.documents, ...added],
    });
    e.target.value = "";
  };

  const removeDocument = (id: string) => {
    onChange({
      ...profile,
      documents: profile.documents.filter((doc) => doc.id !== id),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="max-w-2xl rounded-3xl border border-black/10 bg-[#FFFFFF] p-6 shadow-2xl">
        <DialogHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FBE9EA] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#D91E2A]">
              <Building2 size={11} aria-hidden="true" />
              APPLICANT DOSSIER · PRE-CHECK
            </span>
          </div>
          <DialogTitle className="text-lg font-extrabold tracking-tight text-[#111111]">
            Verify your company profile &amp; documents
          </DialogTitle>
          <DialogDescription className="text-xs text-neutral-600">
            The AI compliance agent scores your eligibility directly against these company details and submitted files before settling {X402_FEE_USDC} USDC.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-1 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Left column: Quick Questionnaire */}
            <div className="space-y-2.5 rounded-2xl border border-black/8 bg-[#F6F5F1] p-3.5">
              <p className="font-mono text-[10px] font-bold tracking-wider text-neutral-500">
                01 · COMPANY QUESTIONNAIRE
              </p>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-neutral-700" htmlFor="applicant-company">
                  Company / Founder Name
                </label>
                <Input
                  id="applicant-company"
                  value={profile.companyName}
                  onChange={(e) => onChange({ ...profile, companyName: e.target.value })}
                  required
                  className="h-8 bg-white text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-neutral-700" htmlFor="applicant-region">
                  Region / Fiscal Address
                </label>
                <Input
                  id="applicant-region"
                  value={profile.region}
                  onChange={(e) => onChange({ ...profile, region: e.target.value })}
                  required
                  className="h-8 bg-white text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-neutral-700" htmlFor="applicant-years">
                  Operating History &amp; Tax Status
                </label>
                <Input
                  id="applicant-years"
                  value={profile.yearsOperating}
                  onChange={(e) => onChange({ ...profile, yearsOperating: e.target.value })}
                  required
                  className="h-8 bg-white text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-neutral-700" htmlFor="applicant-stage">
                  Project / Prototype Stage
                </label>
                <Input
                  id="applicant-stage"
                  value={profile.projectStage}
                  onChange={(e) => onChange({ ...profile, projectStage: e.target.value })}
                  required
                  className="h-8 bg-white text-xs"
                />
              </div>
            </div>

            {/* Right column: Supporting Documents */}
            <div className="flex flex-col justify-between rounded-2xl border border-black/8 bg-[#F6F5F1] p-3.5">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="font-mono text-[10px] font-bold tracking-wider text-neutral-500">
                    02 · SUPPORTING DOCUMENTS ({profile.documents.length})
                  </p>
                </div>
                <div className="max-h-[188px] space-y-2 overflow-y-auto pr-0.5">
                  {profile.documents.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-black/15 bg-white/70 p-3 text-center text-[11px] text-neutral-500">
                      No documents attached. Upload files below or continue to flag missing docs.
                    </p>
                  ) : (
                    profile.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-black/8 bg-white px-2.5 py-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <FileBadge fileType={doc.fileType} />
                            <span className="truncate text-xs font-semibold text-neutral-900">
                              {doc.name}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-neutral-500">
                            {doc.category} · {doc.sizeLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeDocument(doc.id)}
                          aria-label={`Remove ${doc.name}`}
                          className="rounded-full p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="mt-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.pptx,.ppt,.xlsx,.xls,.csv,.doc,.docx"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-full border-dashed border-black/20 bg-white text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                >
                  <Upload size={13} aria-hidden="true" />
                  Upload document (.pdf, .pptx, .xlsx)
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-black/8 pt-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="rounded-full text-xs text-neutral-600"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="rounded-full bg-[#D91E2A] px-5 text-xs font-bold text-white hover:bg-[#b91822]"
            >
              {provider === "pollar"
                ? `Confirm & Pay ${X402_FEE_USDC} USDC (Pollar)`
                : `Confirm & Pay ${X402_FEE_USDC} USDC (x402)`}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
