"""Generate additional workload scenarios for robust model training.

This is explicitly synthetic augmentation. It is useful for software testing
and demonstration, not evidence of real workforce or productivity accuracy.
"""

from pathlib import Path

import numpy as np
import pandas as pd


SEED = 20261211
ROWS = 15000
OUTPUT = Path(__file__).resolve().parent / "training_data_extended.csv"


def generate(rows: int = ROWS, seed: int = SEED) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    scenario = rng.choice(["steady", "sprint", "overload", "new_hire"], rows, p=[.45, .2, .2, .15])
    estimated = np.clip(rng.lognormal(mean=2.15, sigma=.65, size=rows), 1, 64)
    estimated[scenario == "sprint"] *= rng.uniform(1.15, 1.8, (scenario == "sprint").sum())
    workload = np.clip(rng.beta(2.2, 2.4, rows) * 1.35, .02, 1.45)
    workload[scenario == "overload"] = np.clip(rng.normal(1.05, .18, (scenario == "overload").sum()), .7, 1.5)
    priority = rng.choice([1, 2, 3, 4], rows, p=[.18, .43, .29, .10])
    complexity = rng.integers(1, 6, rows)
    skills = rng.integers(1, 8, rows)
    experience = np.clip(rng.gamma(2.1, 2.2, rows), 0, 20)
    experience[scenario == "new_hire"] = np.clip(rng.normal(1.1, .55, (scenario == "new_hire").sum()), 0, 4)
    match = np.clip(rng.beta(6, 2, rows), .15, 1)
    match[scenario == "new_hire"] = np.clip(match[scenario == "new_hire"] - .12, .1, 1)
    performance = np.clip(rng.normal(1.0, .13, rows), .55, 1.45)

    # Non-linear interactions model the operational intuition: pressure and
    # skill gaps compound rather than simply add.
    pressure = 1 + .18 * workload + .22 * np.maximum(workload - .85, 0) ** 2
    urgency = 1 + .035 * (priority - 2) + .018 * (priority == 4)
    complexity_factor = 1 + .055 * complexity + .012 * complexity ** 2
    skill_gap_factor = 1 + .32 * (1 - match) + .018 * skills * (1 - match)
    experience_factor = 1 - .16 * (1 - np.exp(-experience / 8))
    performance_factor = np.clip(1 / performance, .65, 1.9)
    interaction = 1 + .025 * complexity * workload + .035 * (1 - match) * workload
    noise_scale = .8 + .055 * estimated + .7 * (workload > 1.0)
    actual = estimated * pressure * urgency * complexity_factor * skill_gap_factor * experience_factor * performance_factor * interaction
    actual += rng.normal(0, noise_scale, rows)
    actual = np.maximum(actual, .5)

    return pd.DataFrame({
        "estimated_hours": estimated,
        "priority": priority,
        "workload_ratio": workload,
        "required_skill_count": skills,
        "task_complexity": complexity,
        "experience_years": experience,
        "skill_match_ratio": match,
        "historical_performance": performance,
        "actual_hours": actual,
        "synthetic_scenario": scenario,
        "source_dataset": "extended_operational_scenarios_v1",
    })


if __name__ == "__main__":
    frame = generate()
    frame.to_csv(OUTPUT, index=False)
    print(f"Generated {len(frame):,} extended synthetic records at {OUTPUT}")
