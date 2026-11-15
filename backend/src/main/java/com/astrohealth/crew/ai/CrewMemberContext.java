package com.astrohealth.crew.ai;

import java.util.List;
import java.util.Map;

public record CrewMemberContext(Long astronautId,String displayName,boolean operationallyAvailable,
                                List<String> operationalRestrictions,List<String> verifiedQualifications,
                                Map<String,HealthSignal> health,int currentWorkloadHours,
                                List<Long> currentTaskIds,List<String> dataGaps) {}
