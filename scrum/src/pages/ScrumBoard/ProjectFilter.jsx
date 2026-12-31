import React from "react";
import { CHEVRON } from "../../utils/chevron";

// Shares its value with the project list in the side panel.
export function ProjectFilter({ value, onChange, projects, className }) {
    return (
        <select value={value} onChange={e => onChange(e.target.value)} className={`${className} appearance-none pr-10 truncate cursor-pointer`} style={CHEVRON} aria-label="Project">
            <option value="all">All projects</option>
            {projects.map(p => <option key={p.name} value={p.name}>{p.project_name || p.name}</option>)}
        </select>
    );
}
