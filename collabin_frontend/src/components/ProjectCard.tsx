"use client";

import React from "react";
import Link from "next/link";
import { Calendar, Users, ArrowUpRight, Lock, Globe } from "lucide-react";
import type { Project } from "@/lib/types";
import { Avatar } from "./Avatar";
import { StatusBadge, formatDateId } from "./StatusBadge";

export function ProjectCard({ project }: { project: Project }) {
  return (
    <Link
      href={`/projects/${project.id}`}
      className="group bg-white rounded-2xl border border-gray-200/80 hover:border-[#F7941D]/60 shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden"
    >
      <div className="relative h-44 w-full bg-gradient-to-br from-orange-50 to-amber-50 overflow-hidden">
        {project.projectPicture ? (
          <img
            src={project.projectPicture}
            alt={project.title}
            className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-[#F7941D]/40 font-bold text-3xl select-none">
            Collab-in
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <StatusBadge status={project.status} />
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium backdrop-blur-sm border ${
              project.visibility === "PRIVATE"
                ? "bg-slate-900/75 text-white border-slate-700"
                : "bg-white/90 text-gray-700 border-gray-200"
            }`}
          >
            {project.visibility === "PRIVATE" ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
            {project.visibility === "PRIVATE" ? "Privat" : "Publik"}
          </span>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar src={project.owner?.profilePicture} name={project.owner?.fullName} size={32} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-gray-900 truncate">{project.owner?.fullName || "Project Owner"}</p>
              <p className="text-[11px] text-gray-500 truncate">{project.owner?.posisiSaatIni || "Inisiator Proyek"}</p>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-[#F7941D] shrink-0 transition-colors" />
        </div>

        <h3 className="text-base font-bold text-gray-900 group-hover:text-[#F7941D] transition-colors line-clamp-1">
          {project.title}
        </h3>
        <p className="text-xs text-gray-600 mt-1.5 line-clamp-2 flex-1 leading-relaxed">
          {project.description || "Tidak ada deskripsi."}
        </p>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {(project.requiredSkills?.length ? project.requiredSkills : project.category || []).slice(0, 3).map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FFF1E0] text-[#D97706] border border-orange-200/70"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-gray-400" />
            {project.memberCount || 1} anggota
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            {project.deadline ? formatDateId(project.deadline) : "Tanpa tenggat"}
          </span>
        </div>
      </div>
    </Link>
  );
}
