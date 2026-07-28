import { useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { MVTHeader } from "@/components/MVTHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Star, CheckCircle2, Shield, RefreshCw } from "lucide-react";

export default function Survey() {
  const params = useParams<{ ticketId: string }>();
  const ticketId = params.ticketId ?? "";
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const { data: existing } = trpc.survey.getByTicketId.useQuery(
    { ticketId },
    { enabled: !!ticketId }
  );

  const { data: ticket } = trpc.tickets.lookup.useQuery(
    { ticketId },
    { enabled: !!ticketId, retry: false }
  );

  const submit = trpc.survey.submit.useMutation({
    onSuccess: () => {
      setSubmitted(true);
      toast.success("Thank you for your feedback!");
    },
    onError: (e) => toast.error(e.message),
  });

  const handleSubmit = () => {
    if (rating < 1 || rating > 5) {
      toast.error("Please select a rating from 1 to 5 stars.");
      return;
    }
    submit.mutate({ ticketId, rating, comment: comment || undefined });
  };

  if (submitted || existing) {
    return (
      <div className="min-h-screen bg-background">
        <MVTHeader />
        <main className="max-w-lg mx-auto px-4 py-16 text-center space-y-6">
          <CheckCircle2 className="h-16 w-16 text-green-400 mx-auto" />
          <h1 className="font-display text-3xl text-foreground">THANK YOU</h1>
          <p className="text-muted-foreground">
            Your feedback has been recorded and helps us serve the MVT team better.
          </p>
          <p className="label-military text-primary text-xs">
            Military Veteran Team working for you to make the best move!
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <MVTHeader />
      <main className="max-w-lg mx-auto px-4 py-12 space-y-8">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-full bg-primary/10 border-2 border-primary/40 flex items-center justify-center mx-auto">
            <Shield className="h-7 w-7 text-primary" />
          </div>
          <h1 className="font-display text-3xl text-foreground">RATE YOUR EXPERIENCE</h1>
          {ticket && (
            <p className="text-muted-foreground text-sm">
              Ticket <span className="ticket-id">{ticketId}</span> — {ticket.requestType}
            </p>
          )}
        </div>

        <div className="glass-card rounded-xl p-8 space-y-6">
          {/* Star Rating */}
          <div>
            <div className="label-military text-muted-foreground mb-4 text-center">
              How would you rate this request?
            </div>
            <div className="flex justify-center gap-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  onClick={() => setRating(star)}
                  className="transition-transform hover:scale-110 active:scale-95"
                >
                  <Star
                    className={`h-10 w-10 transition-colors ${
                      star <= (hovered || rating)
                        ? "text-primary fill-primary"
                        : "text-muted-foreground/30"
                    }`}
                  />
                </button>
              ))}
            </div>
            {rating > 0 && (
              <p className="text-center label-military text-primary mt-3 text-sm">
                {rating === 1 && "NEEDS IMPROVEMENT"}
                {rating === 2 && "BELOW EXPECTATIONS"}
                {rating === 3 && "SATISFACTORY"}
                {rating === 4 && "GOOD WORK"}
                {rating === 5 && "OUTSTANDING — HOOAH!"}
              </p>
            )}
          </div>

          {/* Comment */}
          <div>
            <div className="label-military text-muted-foreground mb-2">
              Additional Comments (Optional)
            </div>
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share any additional feedback..."
              className="bg-input border-border text-foreground resize-none"
              rows={4}
            />
          </div>

          <Button
            onClick={handleSubmit}
            disabled={rating === 0 || submit.isPending}
            className="w-full bg-primary text-primary-foreground label-military"
          >
            {submit.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Star className="h-4 w-4 mr-2" />
            )}
            SUBMIT FEEDBACK
          </Button>
        </div>
      </main>
    </div>
  );
}
