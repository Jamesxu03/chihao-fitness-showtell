"use client";
import type { Card } from "@/lib/client";
import type * as C from "@/lib/agent/cards";
import type { CardProps } from "./shared";
import { FoodLog } from "./FoodLog";
import { RecipeOptions } from "./RecipeOptions";
import { Portion } from "./Portion";
import { Plan, Shopping } from "./Plan";
import { Status, Summary, Weight } from "./Progress";
import { Workout } from "./Workout";
import { Connect } from "./Connect";
import { Proposal } from "./Proposal";

export function CardView(p: CardProps<Card>) {
  const c = p.card;
  switch (c.type) {
    case "food_log": return <FoodLog {...(p as CardProps<C.FoodLogCard>)} />;
    case "recipe_options": return <RecipeOptions {...(p as CardProps<C.RecipeOptionsCard>)} />;
    case "portion": return <Portion {...(p as CardProps<C.PortionCard>)} />;
    case "plan": return <Plan {...(p as CardProps<C.PlanCard>)} />;
    case "shopping": return <Shopping {...(p as CardProps<C.ShoppingCard>)} />;
    case "weight": return <Weight {...(p as CardProps<C.WeightCard>)} />;
    case "summary": return <Summary {...(p as CardProps<C.SummaryCard>)} />;
    case "status": return <Status {...(p as CardProps<C.StatusCard>)} />;
    case "workout": return <Workout {...(p as CardProps<C.WorkoutCard>)} />;
    case "connect": return <Connect {...(p as CardProps<C.ConnectCard>)} />;
    case "proposal": return <Proposal {...(p as CardProps<C.ProposalCard>)} />;
    default: return null;
  }
}
