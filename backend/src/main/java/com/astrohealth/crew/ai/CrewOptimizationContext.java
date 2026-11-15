package com.astrohealth.crew.ai;

import java.time.Instant;
import java.util.List;

public record CrewOptimizationContext(String crewId,Instant preparedAt,String missionName,
                                      Integer missionDay,String missionPhase,
                                      List<CrewMemberContext> crew,List<TaskContext> tasks,
                                      int unavailableCrewMembers) {}
