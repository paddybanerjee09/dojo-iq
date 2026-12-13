import { useState } from "react";
import { choices, type Edit, type Mode, type Observation } from "./contract";
import { clock, roleNames } from "./selection";

export const label = (key: string) => key.replaceAll("_", " ");
export const title = (e: Observation) =>
  (e.side === "unknown" ? "" : e.side + " ") + label(e.subtype === "unknown" ? e.family : e.subtype);

function Field({ name, options, value, onChange }: {
  name: string; options: string[]; value?: string; onChange?: (value: string) => void;
}) {
  return <label>{name}<select className="ws-field" name={name} defaultValue={value}
    onChange={(e) => onChange?.(e.target.value)}>{options.map((item) =>
      <option key={item} value={item}>{label(item)}</option>)}</select></label>;
}

const categories = {
  punch: ["unknown", "straight", "jab", "cross", "hook", "uppercut"],
  kick: ["unknown", "front_kick", "round_kick"],
  defense: ["unknown", "block", "parry", "slip", "roll", "pull", "step_away", "check"],
  other: ["other"], unknown: ["unknown"],
};

export function Editor({ event, peak, actor, mode, save, close }: {
  event?: Observation; peak: number; actor: Observation["actor"]; mode: Mode;
  save: (edit: Edit) => void; close: () => void;
}) {
  const [family, setFamily] = useState<Observation["family"]>(event?.family ?? "punch");
  const [outcome, setOutcome] = useState<string>(event?.contact ?? "unknown");
  const contact = family !== "defense" && mode !== "shadowboxing";
  const pad = mode === "padwork";
  return <form className="ar-edit ws-enter" onSubmit={(e) => {
    e.preventDefault();
    const input = new FormData(e.currentTarget);
    const changes = choices.partial().parse({
      family, subtype: input.get("Movement"), side: input.get("Side"), stance: input.get("Stance"),
      ...(contact && { contact: input.get("Outcome"), region: input.get("Region") ?? "unclear" }),
      ...(pad && contact && { recipient: input.get("Target") || null }),
      ...(mode === "sparring" && contact && { defenses: input.getAll("defense") }),
    });
    save({ op: event ? "update" : "add", id: event?.id ?? crypto.randomUUID(), peak, actor, changes });
  }}>
    <strong>{event ? "Correct event" : "Add event"} · {roleNames[actor]} · {clock(peak)}</strong>
    <div className="ar-pair">
      <Field name="Family" options={Object.keys(categories).filter((f) => mode === "shadowboxing" || f !== "defense")}
        value={family} onChange={(f) => setFamily(choices.shape.family.parse(f))}/>
      <Field key={family} name="Movement" options={categories[family]} value={event?.subtype} />
      <Field name="Side" options={["unknown","left","right"]} value={event?.side}/>
      <Field name="Stance" options={choices.shape.stance.options} value={event?.stance}/>
      {contact && <Field name="Outcome" options={["unknown","likely_contact","likely_miss"]}
        value={outcome} onChange={setOutcome}/>}
      {contact && pad && <Field name="Target" options={["","pad1","pad2","holder"]} value={event?.recipient ?? ""}/>}
      {contact && mode !== "bagwork" && outcome === "likely_contact" &&
        <Field name="Region" options={pad ? ["pad","other","mixed","unclear"] :
          ["unclear","guard","head","torso","leg","mixed","other"]} value={event?.region}/>}
    </div>
    {contact && mode === "sparring" && <fieldset>
      <legend>Visible defense</legend>
      <div className="ar-controls">{choices.shape.defenses.element.options.filter((d) => d !== "not_applicable").map((d) =>
        <label key={d}><input type="checkbox" name="defense" value={d}
          defaultChecked={event?.defenses.includes(d)}/>{label(d)}</label>)}</div>
    </fieldset>}
    <div className="ar-controls"><button className="ws-btn ws-primary">Save correction</button>
      <button type="button" className="ws-btn" onClick={close}>Cancel</button></div>
  </form>;
}

export function Evidence({ event, edit, save }: {
  event: Observation; edit: () => void; save: (op: "confirm" | "remove") => void;
}) {
  const [removing, setRemoving] = useState(false);
  return <section className="ar-evidence ws-enter">
    <div>
      <p className="ws-muted">{roleNames[event.actor]} · {clock(event.start)} – {clock(event.end)}</p>
      <h2 className="ws-heading">{title(event)}</h2>
      <p>Peak {clock(event.peak)} · {event.review === "pending" ? "Estimate" : label(event.review)}</p>
    </div>
    {event.contact !== "not_applicable" && <div>
      <strong>{label(event.contact)} · {label(event.region)}</strong>
      {event.recipient && <p>Target · {roleNames[event.recipient]}</p>}
      {event.defenses[0] !== "not_applicable" && <p>Defense · {event.defenses.map(label).join(", ")}<br/>
        Apparent effect · {label(event.effect)}</p>}
    </div>}
    <div>
      <p>Evidence · {event.strength} (qualitative)</p>
      {event.evidence.map((s) => <p key={s}>{s}</p>)}
      {event.reasons.map((s) => <p className="ws-muted" key={s}>{label(s)}</p>)}
    </div>
    <dl>{Object.entries(event.metrics).map(([k,v]) =>
      <div key={k}><dt>{label(k)}</dt><dd>{v.value} {v.unit}</dd></div>)}</dl>
    <p className="ws-muted">{event.provenance} · {event.stance} stance</p>
    <div className="ar-controls">
      {event.review === "pending" && <button className="ws-btn" onClick={() => save("confirm")}>Confirm</button>}
      <button className="ws-btn" onClick={edit}>Correct</button>
      <button className="ws-btn" onClick={() => removing ? save("remove") : setRemoving(true)}>
        {removing ? "Confirm removal" : "Remove"}
      </button>
      {removing && <button className="ws-btn" onClick={() => setRemoving(false)}>Keep</button>}
    </div>
  </section>;
}
