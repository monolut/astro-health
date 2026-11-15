package com.astrohealth.crew.ai;

import com.astrohealth.crew.CrewTaskPriority;
import java.time.Instant;
import java.util.List;

public record TaskContext(Long taskId,String title,String description,CrewTaskPriority priority,
                          int estimatedHours,String requiredQualification,Long previousAstronautId,
                          String status,Instant deadline,boolean reassignmentPermitted,
                          boolean postponementPermitted,List<Long> dependencies) {}
