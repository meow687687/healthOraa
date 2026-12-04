import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { programMessageSchema } from "@healthoraa/validation";
import type { ProgramMessageInput } from "@healthoraa/validation";
import { BTN_PRIMARY, ERROR_TEXT, INPUT, cn } from "@healthoraa/ui";
import { useDoctor } from "../../context/DoctorContext";
import { useNutritionProgramMessages, useSendNutritionProgramMessage } from "../../hooks/useNutritionPrograms";
import type { NutritionProgram } from "../../hooks/useNutritionPrograms";

export function NutritionProgramThread({ program }: { program: NutritionProgram }) {
  const { doctor } = useDoctor();
  const messages = useNutritionProgramMessages(program.id);
  const send = useSendNutritionProgramMessage(program);
  const listRef = useRef<HTMLDivElement>(null);
  const { register, handleSubmit, reset, formState } = useForm<ProgramMessageInput>({
    resolver: zodResolver(programMessageSchema),
    mode: "onTouched",
    defaultValues: { content: "" },
  });

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages.data?.length]);

  const submit = async (values: ProgramMessageInput) => {
    try {
      await send.mutateAsync(values.content);
      reset({ content: "" });
    } catch {
      // Keep the draft visible; the send error is shown below.
    }
  };

  return (
    <section className="mt-4 rounded-2xl border border-aura-line bg-aura-s2 p-4" aria-label="Program messages">
      <div ref={listRef} role="log" aria-live="polite" className="max-h-72 min-h-20 space-y-3 overflow-y-auto">
        {messages.isPending && <p className="text-xs text-text-muted">Loading messages...</p>}
        {messages.isError && <p className="text-xs text-accent-red">Could not load messages: {messages.error.message}</p>}
        {messages.data?.length === 0 && <p className="text-xs text-text-muted">No messages yet. Send a first check-in.</p>}
        {messages.data?.map((message) => {
          const isOwn = message.sender_id === doctor.id;
          return (
            <div key={message.id} className={cn("flex", isOwn ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-2xl px-3 py-2", isOwn ? "bg-accent-blue/15 text-text-primary" : "bg-aura-s1 text-text-secondary")}>
                <p className="whitespace-pre-wrap text-sm">{message.content}</p>
                <time className="mt-1 block text-right text-[10px] text-text-muted" dateTime={message.created_at}>
                  {new Date(message.created_at).toLocaleString()}
                </time>
              </div>
            </div>
          );
        })}
      </div>
      {new Date() < new Date(program.expires_at) ? (
        <form onSubmit={handleSubmit(submit)} noValidate className="mt-4 space-y-2 border-t border-aura-line pt-4">
          <label htmlFor={`nutrition-message-${program.id}`} className="sr-only">Message {program.patient?.full_name ?? "client"}</label>
          <textarea id={`nutrition-message-${program.id}`} rows={2} placeholder="Write a client check-in" className={cn(INPUT, "resize-none")} aria-invalid={Boolean(formState.errors.content)} {...register("content")} />
          {formState.errors.content && <p className={ERROR_TEXT}>{formState.errors.content.message}</p>}
          {send.isError && <p className={ERROR_TEXT}>{send.error.message}</p>}
          <div className="flex justify-end"><button className={BTN_PRIMARY} type="submit" disabled={send.isPending}><Send className="h-4 w-4" />{send.isPending ? "Sending" : "Send"}</button></div>
        </form>
      ) : <p className="mt-3 border-t border-aura-line pt-3 text-xs text-text-muted">This program&apos;s messaging period has ended.</p>}
    </section>
  );
}
