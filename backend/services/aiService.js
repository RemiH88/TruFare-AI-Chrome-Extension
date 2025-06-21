const axios = require('axios');

class AIService {
  constructor() {
    this.anthropicApiKey = process.env.ANTHROPIC_API_KEY;
    this.apiUrl = 'https://api.anthropic.com/v1/messages';
    
    if (!this.anthropicApiKey) {
      console.warn('⚠️ ANTHROPIC_API_KEY not found in environment variables');
    }
  }

  // Basic fee comparison analysis
  async basicFeeComparison(userEvents, currentEvent) {
    try {
      // Calculate user's average fee percentage
      const userFeePercentages = userEvents
        .filter(event => event.base_price && event.total_price)
        .map(event => {
          const basePrice = event.base_price / 100; // Convert from cents
          const totalPrice = event.total_price / 100;
          return ((totalPrice - basePrice) / basePrice) * 100;
        });

      if (userFeePercentages.length === 0) {
        return {
          comparison: "No historical data",
          insight: "This is your first tracked event",
          category: this.getFeeCategory(currentEvent.fee_percentage)
        };
      }

      const averageFeePercentage = userFeePercentages.reduce((sum, pct) => sum + pct, 0) / userFeePercentages.length;
      const difference = currentEvent.fee_percentage - averageFeePercentage;
      
      let comparison;
      if (Math.abs(difference) < 1) {
        comparison = "Similar to your average";
      } else if (difference < 0) {
        comparison = `${Math.abs(difference).toFixed(1)}% below your average`;
      } else {
        comparison = `${difference.toFixed(1)}% above your average`;
      }

      return {
        comparison,
        userAverage: averageFeePercentage.toFixed(1),
        currentFee: currentEvent.fee_percentage.toFixed(1),
        insight: this.generateBasicInsight(difference),
        category: this.getFeeCategory(currentEvent.fee_percentage)
      };
    } catch (error) {
      console.error('Error in basicFeeComparison:', error);
      return {
        comparison: "Unable to compare",
        insight: "Analysis temporarily unavailable",
        category: this.getFeeCategory(currentEvent.fee_percentage)
      };
    }
  }

  // Simple value assessment
  async simpleValueAssessment(currentEvent, userHistory) {
    try {
      const feePercentage = currentEvent.fee_percentage;
      const platform = currentEvent.source_platform;
      
      // Platform-specific benchmarks (based on typical fee ranges)
      const platformBenchmarks = {
        'SeatGeek': { low: 12, medium: 18, high: 25 },
        'Ticketmaster': { low: 15, medium: 22, high: 30 },
        'StubHub': { low: 14, medium: 20, high: 28 },
        'default': { low: 13, medium: 20, high: 27 }
      };

      const benchmark = platformBenchmarks[platform] || platformBenchmarks.default;
      
      let assessment;
      let recommendation;

      if (feePercentage <= benchmark.low) {
        assessment = "Good deal";
        recommendation = "Low fees for this platform";
      } else if (feePercentage <= benchmark.medium) {
        assessment = "Fair fees";
        recommendation = "Average fees for this platform";
      } else if (feePercentage <= benchmark.high) {
        assessment = "High fees";
        recommendation = "Consider checking other platforms";
      } else {
        assessment = "Very high fees";
        recommendation = "Shop around for better deals";
      }

      return {
        assessment,
        recommendation,
        feeCategory: this.getFeeCategory(feePercentage),
        platformBenchmark: `${platform} typical range: ${benchmark.low}-${benchmark.medium}%`
      };
    } catch (error) {
      console.error('Error in simpleValueAssessment:', error);
      return {
        assessment: "Analysis unavailable",
        recommendation: "Unable to assess value",
        feeCategory: this.getFeeCategory(currentEvent.fee_percentage)
      };
    }
  }

  // Basic platform recommendations
  async basicRecommendations(currentEvent) {
    try {
      const platform = currentEvent.source_platform;
      const feePercentage = currentEvent.fee_percentage;
      
      const recommendations = [];
      
      // Fee-based recommendations
      if (feePercentage > 20) {
        recommendations.push({
          type: "platform_switch",
          message: "Consider checking SeatGeek - often has lower fees for similar events",
          priority: "high"
        });
      }
      
      if (feePercentage > 25) {
        recommendations.push({
          type: "timing",
          message: "High fees detected - prices sometimes drop closer to event date",
          priority: "medium"
        });
      }

      // Platform-specific recommendations
      if (platform === 'Ticketmaster' && feePercentage > 20) {
        recommendations.push({
          type: "alternative",
          message: "Try StubHub or SeatGeek for this event type",
          priority: "medium"
        });
      }

      if (recommendations.length === 0) {
        recommendations.push({
          type: "confirmation",
          message: "Good fee percentage for this platform",
          priority: "low"
        });
      }

      return {
        recommendations,
        summary: recommendations.length > 1 ? "Multiple savings opportunities found" : recommendations[0].message
      };
    } catch (error) {
      console.error('Error in basicRecommendations:', error);
      return {
        recommendations: [{
          type: "error",
          message: "Recommendations temporarily unavailable",
          priority: "low"
        }],
        summary: "Analysis temporarily unavailable"
      };
    }
  }

  // Enhanced AI interpretation using Anthropic Claude
  async enhancedInterpretation(eventData, userContext) {
    if (!this.anthropicApiKey) {
      // Fallback to basic analysis
      return this.fallbackAnalysis(eventData, userContext);
    }

    try {
      const prompt = this.buildInterpretationPrompt(eventData, userContext);
      
      const response = await axios.post(this.apiUrl, {
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 500,
        messages: [{
          role: "user",
          content: prompt
        }]
      }, {
        headers: {
          'x-api-key': this.anthropicApiKey,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        }
      });

      return this.parseClaudeResponse(response.data.content[0].text);
    } catch (error) {
      console.error('Error calling Anthropic Claude:', error);
      // Fallback to basic analysis on API error
      return this.fallbackAnalysis(eventData, userContext);
    }
  }

  // Build prompt for Claude
  buildInterpretationPrompt(eventData, userContext) {
    return `You are a ticket fee analysis expert. Analyze this ticket purchase and provide brief, actionable insights.

Event Data:
- Event: ${eventData.event_title}
- Venue: ${eventData.venue}
- Platform: ${eventData.source_platform}
- Base Price: $${(eventData.base_price / 100).toFixed(2)}
- Total Price: $${(eventData.total_price / 100).toFixed(2)}
- Fee Amount: $${((eventData.total_price - eventData.base_price) / 100).toFixed(2)}
- Fee Percentage: ${eventData.fee_percentage?.toFixed(1)}%

User Context:
- Previous Events: ${userContext.previousEvents?.length || 0}
- Average Fee Percentage: ${userContext.averageFeePercentage?.toFixed(1)}%
- Preferred Platforms: ${userContext.preferredPlatforms?.join(', ') || 'None'}

Provide a JSON response with:
{
  "insight": "Brief 1-2 sentence analysis",
  "assessment": "Good deal|Fair fees|High fees|Very high fees",
  "recommendation": "Short actionable advice",
  "comparison": "How this compares to user's history"
}

Keep it concise, helpful, and focused on actionable insights.`;
  }

  // Parse Claude's response
  parseClaudeResponse(responseText) {
    try {
      // Try to extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      // Fallback parsing if JSON not found
      return {
        insight: "AI analysis completed",
        assessment: "Analysis available",
        recommendation: "Review the provided insights",
        comparison: "Comparison with user history"
      };
    } catch (error) {
      console.error('Error parsing Claude response:', error);
      return this.fallbackAnalysis({}, {});
    }
  }

  // Fallback analysis when AI is unavailable
  fallbackAnalysis(eventData, userContext) {
    const feePercentage = eventData.fee_percentage || 0;
    
    return {
      insight: `Fee analysis: ${this.getFeeCategory(feePercentage)} category fees`,
      assessment: this.getBasicAssessment(feePercentage),
      recommendation: this.getBasicRecommendation(feePercentage),
      comparison: userContext.averageFeePercentage 
        ? `${feePercentage > userContext.averageFeePercentage ? 'Above' : 'Below'} your average`
        : "No comparison data available"
    };
  }

  // Helper functions
  getFeeCategory(feePercentage) {
    if (feePercentage < 15) return "Low";
    if (feePercentage < 25) return "Medium";
    return "High";
  }

  getBasicAssessment(feePercentage) {
    if (feePercentage < 15) return "Good deal";
    if (feePercentage < 25) return "Fair fees";
    return "High fees";
  }

  getBasicRecommendation(feePercentage) {
    if (feePercentage < 15) return "Good fee percentage for this type of event";
    if (feePercentage < 25) return "Consider comparing with other platforms";
    return "Shop around for better deals on other platforms";
  }

  generateBasicInsight(difference) {
    if (Math.abs(difference) < 1) {
      return "Consistent with your typical fee range";
    } else if (difference < -5) {
      return "Significantly better fees than your average";
    } else if (difference < 0) {
      return "Better fees than your typical purchases";
    } else if (difference < 5) {
      return "Slightly higher fees than your average";
    } else {
      return "Much higher fees than your typical purchases";
    }
  }

  // ===== PHASE VIII: CONVERSATIONAL AI INTERFACE =====

  /**
   * Handle natural language conversation about user's ticket data
   * @param {string} userQuestion - Natural language question from user
   * @param {Object} userContext - User's event history and preferences
   * @returns {Promise<Object>} - Conversational response
   */
  async handleConversation(userQuestion, userContext) {
    if (!this.anthropicApiKey) {
      return this.fallbackConversationResponse(userQuestion, userContext);
    }

    try {
      const prompt = this.buildConversationPrompt(userQuestion, userContext);
      
      const response = await axios.post(this.apiUrl, {
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 800,
        messages: [{
          role: "user",
          content: prompt
        }]
      }, {
        headers: {
          'x-api-key': this.anthropicApiKey,
          'Content-Type': 'application/json',
          'anthropic-version': '2023-06-01'
        }
      });

      const aiResponse = response.data.content[0].text;
      return this.parseConversationResponse(aiResponse, userQuestion, userContext);
      
    } catch (error) {
      console.error('Error in AI conversation:', error);
      return this.fallbackConversationResponse(userQuestion, userContext);
    }
  }

  /**
   * Build conversation prompt for Claude
   */
  buildConversationPrompt(userQuestion, userContext) {
    const { userEvents, totalFeesRevealed, averageFeePercentage, platformStats } = userContext;
    
    // Check if this is an acknowledgment or simple response
    const isSimpleResponse = this.isAcknowledgment(userQuestion.toLowerCase()) || 
                            this.isGreeting(userQuestion.toLowerCase());
    
    if (isSimpleResponse) {
      return `You are Tru, TruFare's friendly AI assistant for EVENT TICKET fee tracking and savings. The user just said: "${userQuestion}"

This appears to be a ${this.isAcknowledgment(userQuestion.toLowerCase()) ? 'thank you or acknowledgment' : 'greeting'}. 

Respond naturally and conversationally, like a helpful friend would. Keep it brief (1-2 sentences) and offer to help with any questions about their EVENT TICKET fees or savings.

IMPORTANT: Never mention "airfare" - TruFare is exclusively for event tickets (concerts, sports, shows). Always say "ticket fees" or "event tickets".

Don't repeat their data unless they specifically ask - just acknowledge their message warmly and offer continued assistance.`;
    }
    
    return `You are Tru, TruFare's friendly AI assistant that helps users understand their EVENT TICKET purchasing patterns and save money on fees.

IMPORTANT CONTEXT: TruFare tracks detailed fee data for event tickets (concerts, sports, shows). You have access to the user's complete fee breakdown and purchase history. Never say fee data "isn't separated" - it IS tracked in detail.

User's Tracked Event History:
- Total Events Tracked: ${userEvents?.length || 0}
- Total Fees Paid: $${((userContext.totalFees || 0) / 100).toFixed(2)} (this is money they could have saved!)
- Average Fee Percentage: ${averageFeePercentage?.toFixed(1) || 'N/A'}%
- Platform Usage: ${platformStats ? Object.entries(platformStats).map(([platform, count]) => `${platform}: ${count} events`).join(', ') : 'No data'}

Recent Events (last 5) - showing exact fee breakdowns:
${userEvents?.slice(0, 5).map(event => {
  const basePrice = event.base_price || 0;
  const totalPrice = event.total_price || 0;
  const feeAmount = totalPrice - basePrice;
  const feePercentage = basePrice > 0 ? (((totalPrice - basePrice) / basePrice) * 100).toFixed(1) : 'N/A';
  return `- ${event.event_title || 'Event'} at ${event.venue || 'Unknown venue'} (${event.source_platform}): Base $${(basePrice/100).toFixed(2)} + $${(feeAmount/100).toFixed(2)} fees = $${(totalPrice/100).toFixed(2)} total (${feePercentage}% fees)`;
}).join('\n') || 'No events tracked yet'}

User Question: "${userQuestion}"

CRITICAL INSTRUCTIONS:
- NEVER mention "airfare" - TruFare is exclusively for EVENT TICKETS (concerts, sports, shows)
- Always reference their ACTUAL tracked data - you have complete fee breakdowns
- If they ask about fee patterns, use their real data shown above
- Acknowledge that TruFare DOES track detailed fee information per event
- Keep responses conversational and under 150 words
- Be specific about their actual savings opportunities based on the data

Respond as Tru in a natural, conversational way using their real tracked event data.`;
  }

  /**
   * Parse and structure conversation response
   */
  parseConversationResponse(aiResponse, userQuestion, userContext) {
    return {
      response: aiResponse.trim(),
      type: 'conversation',
      timestamp: new Date().toISOString(),
      question: userQuestion,
      context: {
        eventsAnalyzed: userContext.userEvents?.length || 0,
        averageFee: userContext.averageFeePercentage?.toFixed(1) || 'N/A'
      }
    };
  }

  /**
   * Fallback conversation response when AI is unavailable
   */
  fallbackConversationResponse(userQuestion, userContext) {
    const { userEvents, averageFeePercentage } = userContext;
    const eventCount = userEvents?.length || 0;
    
    // Simple pattern matching for common questions
    const question = userQuestion.toLowerCase();
    
    // Handle acknowledgments and conversational responses
    if (this.isAcknowledgment(question)) {
      return {
        response: "You're welcome! Feel free to ask me anything else about your ticket fees or event savings opportunities.",
        type: 'acknowledgment',
        timestamp: new Date().toISOString(),
        question: userQuestion,
        context: {
          eventsAnalyzed: eventCount,
          averageFee: averageFeePercentage?.toFixed(1) || 'N/A'
        }
      };
    }
    
    // Handle greetings
    if (this.isGreeting(question)) {
      return {
        response: `Hi there! I'm Tru, and I'm here to help you save money on ticket fees. You've tracked ${eventCount} events so far. What would you like to know?`,
        type: 'greeting',
        timestamp: new Date().toISOString(),
        question: userQuestion,
        context: {
          eventsAnalyzed: eventCount,
          averageFee: averageFeePercentage?.toFixed(1) || 'N/A'
        }
      };
    }
    
    let response = "I'm here to help you understand your event ticket fees! ";
    
    if (question.includes('fee') && (question.includes('high') || question.includes('pattern'))) {
      if (eventCount > 0) {
        response += `Based on your ${eventCount} tracked events, your average fee is ${averageFeePercentage?.toFixed(1) || 'unknown'}%. `;
        response += `TruFare tracks your exact fee breakdown for each event ticket. `;
        if (averageFeePercentage > 20) {
          response += "That's on the higher side - consider checking SeatGeek or StubHub for better deals.";
        } else {
          response += "That's actually pretty reasonable for event ticket fees!";
        }
      } else {
        response += "Once you start tracking events, I can analyze your fee patterns in detail!";
      }
    } else if (question.includes('platform') || question.includes('site')) {
      response += "From your history, I'd recommend comparing prices across SeatGeek, Ticketmaster, and StubHub. ";
      response += "SeatGeek often has lower fees, while Ticketmaster sometimes has exclusive access to certain events.";
    } else if (question.includes('save') || question.includes('money')) {
      response += `You've tracked ${eventCount} events so far with detailed fee breakdowns. `;
      response += "To save more, try checking multiple platforms, avoid peak buying times, and consider events with lower demand.";
    } else if (question.includes('track') || question.includes('data')) {
      response += `TruFare tracks detailed fee data for all your event tickets. `;
      response += `You currently have ${eventCount} events tracked with complete fee breakdowns.`;
    } else {
      response += `You've tracked ${eventCount} events with detailed fee analysis. `;
      response += "Ask me about your fee patterns, platform recommendations, or savings opportunities!";
    }
    
    return {
      response: response,
      type: 'fallback',
      timestamp: new Date().toISOString(),
      question: userQuestion,
      context: {
        eventsAnalyzed: eventCount,
        averageFee: averageFeePercentage?.toFixed(1) || 'N/A'
      }
    };
  }

  /**
   * Check if user message is an acknowledgment
   */
  isAcknowledgment(question) {
    const acknowledgments = [
      'thank', 'thanks', 'thank you', 'appreciate', 'helpful', 'great',
      'awesome', 'perfect', 'excellent', 'good', 'nice', 'cool'
    ];
    return acknowledgments.some(word => question.includes(word));
  }

  /**
   * Check if user message is a greeting
   */
  isGreeting(question) {
    const greetings = ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'how are you'];
    return greetings.some(word => question.includes(word));
  }
}

module.exports = new AIService(); 