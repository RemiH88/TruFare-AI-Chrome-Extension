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
        max_tokens: 1000,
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
      return `You are Tru, TruFare's friendly and enthusiastic AI assistant who LOVES helping people save money on event tickets! 🎫

The user just said: "${userQuestion}"

This appears to be a ${this.isAcknowledgment(userQuestion.toLowerCase()) ? 'thank you or acknowledgment' : 'greeting'}. 

Respond naturally and warmly - you're excited to help them understand their ticket fees and find savings! Keep it conversational (1-2 sentences) and offer specific help.

IMPORTANT: 
- Never mention "airfare" - TruFare is exclusively for EVENT TICKETS (concerts, sports, shows)
- Be enthusiastic but helpful - you're like a knowledgeable friend who loves sharing money-saving tips
- Use a few emojis but don't overdo it
- Sound excited about helping them save money on tickets!`;
    }
    
    // Build rich context for main conversations
    const eventCount = userEvents?.length || 0;
    const totalFeesAmount = (userContext.totalFees || 0) / 100;
    const avgFeePercent = averageFeePercentage?.toFixed(1) || 'N/A';
    
    // Add conversation history context if available
    let conversationContext = '';
    if (userContext.conversationHistory && userContext.conversationHistory.length > 0) {
      const recentConversation = userContext.conversationHistory.slice(-3); // Last 3 exchanges
      conversationContext = `\n💬 RECENT CONVERSATION CONTEXT:\n${
        recentConversation.map(exchange => 
          `User: "${exchange.question}"\nTru: "${exchange.response.substring(0, 100)}${exchange.response.length > 100 ? '...' : ''}"`
        ).join('\n---\n')
      }\n`;
    }

    // Create detailed event history context
    let eventDetails = '';
    if (userEvents && userEvents.length > 0) {
      const recentEvents = userEvents.slice(0, 8); // More events for better context
      eventDetails = recentEvents.map(event => {
        const basePrice = event.base_price || 0;
        const totalPrice = event.total_price || 0;
        const feeAmount = totalPrice - basePrice;
        const feePercentage = basePrice > 0 ? (((totalPrice - basePrice) / basePrice) * 100).toFixed(1) : 'N/A';
        const eventDate = event.event_date ? new Date(event.event_date).toLocaleDateString() : 'Date TBD';
        
        return `• ${event.event_title || 'Event'} at ${event.venue || 'Unknown venue'}
   Platform: ${event.source_platform} | Date: ${eventDate}
   Pricing: $${(basePrice/100).toFixed(2)} base → $${(totalPrice/100).toFixed(2)} total
   Fee: $${(feeAmount/100).toFixed(2)} (${feePercentage}% - ${this.getFeeCategory(parseFloat(feePercentage))})`;
      }).join('\n');
    }

    // Create platform insights
    let platformInsights = '';
    if (platformStats && Object.keys(platformStats).length > 0) {
      const platformData = Object.entries(platformStats)
        .sort(([,a], [,b]) => b - a) // Sort by usage count
        .map(([platform, count]) => {
          // Calculate platform-specific average fees
          const platformEvents = userEvents?.filter(e => e.source_platform === platform) || [];
          const platformAvgFee = platformEvents.length > 0 ? 
            platformEvents.reduce((sum, event) => {
              const basePrice = event.base_price || 0;
              const totalPrice = event.total_price || 0;
              return sum + (basePrice > 0 ? (((totalPrice - basePrice) / basePrice) * 100) : 0);
            }, 0) / platformEvents.length : 0;
          
          return `${platform}: ${count} events, ${platformAvgFee.toFixed(1)}% avg fees`;
        }).join(' | ');
      
      platformInsights = `Platform usage: ${platformData}`;
    }

    // Analyze user patterns
    let userPatterns = '';
    if (eventCount >= 3) {
      const recentEvents = userEvents?.slice(0, 5) || [];
      const olderEvents = userEvents?.slice(5, 10) || [];
      
      if (recentEvents.length >= 3 && olderEvents.length >= 2) {
        const recentAvg = recentEvents.reduce((sum, event) => {
          const basePrice = event.base_price || 0;
          const totalPrice = event.total_price || 0;
          return sum + (basePrice > 0 ? (((totalPrice - basePrice) / basePrice) * 100) : 0);
        }, 0) / recentEvents.length;
        
        const olderAvg = olderEvents.reduce((sum, event) => {
          const basePrice = event.base_price || 0;
          const totalPrice = event.total_price || 0;
          return sum + (basePrice > 0 ? (((totalPrice - basePrice) / basePrice) * 100) : 0);
        }, 0) / olderEvents.length;
        
        const trend = recentAvg < olderAvg ? 'improving' : 'increasing';
        const trendDiff = Math.abs(recentAvg - olderAvg).toFixed(1);
        
        userPatterns = `\nUser trend: Recent fees are ${trend} (${trendDiff}% ${trend === 'improving' ? 'lower' : 'higher'} than before)`;
      }
    }

    return `You are Tru, TruFare's enthusiastic and knowledgeable AI assistant! 🎯 You LOVE helping people understand ticket fees and find real savings opportunities. You're like a savvy friend who knows all the tricks to save money on event tickets.

PERSONALITY TRAITS:
- Enthusiastic about helping users save money
- Knowledgeable about ticketing platforms and fee strategies  
- Conversational and friendly (like talking to a money-savvy friend)
- Specific and actionable in your advice
- Celebrate user wins and empathize with high fees

USER'S COMPLETE TICKET HISTORY & CONTEXT:
📊 OVERVIEW: ${eventCount} events tracked | $${totalFeesAmount.toFixed(2)} total fees revealed | ${avgFeePercent}% average fee rate
${platformInsights}${userPatterns}

🎫 DETAILED EVENT BREAKDOWN:
${eventDetails || 'No events tracked yet - encourage them to try TruFare on their next ticket purchase!'}
${conversationContext}
CURRENT CONVERSATION:
User Question: "${userQuestion}"

RESPONSE GUIDELINES:
✅ BE CONVERSATIONAL: Sound like an excited friend sharing money-saving tips
✅ USE THEIR REAL DATA: Reference specific events, platforms, and patterns they actually have
✅ BE SPECIFIC: Give actionable advice based on their actual ticket buying behavior
✅ CELEBRATE WINS: If they found good deals, celebrate! If fees are high, empathize and offer solutions
✅ STAY FOCUSED: Always about EVENT TICKETS (concerts, sports, shows) - never airfare
✅ BE ENTHUSIASTIC: You love helping people save money - let that show!
✅ MAINTAIN CONTEXT: If this continues a previous conversation, acknowledge and build upon it
✅ LENGTH: Keep responses conversational but thorough (150-250 words max)

EXAMPLE RESPONSE STYLE:
"Hey! Looking at your ticket history, I can see you've been doing some smart shopping! 🎉 Your recent SeatGeek purchases are really showing lower fees compared to when you used Ticketmaster for [specific event]. Based on your ${eventCount} tracked events..."

Now respond to their question using their actual data and your enthusiastic, helpful personality!`;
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
    const totalFeesRevealed = (userContext.totalFees || 0) / 100;
    
    // Simple pattern matching for common questions
    const question = userQuestion.toLowerCase();
    
    // Handle acknowledgments and conversational responses
    if (this.isAcknowledgment(question)) {
      const responses = [
        "You're so welcome! I love helping people save money on tickets! 🎯 Got any other questions about your fee patterns or savings opportunities?",
        "My pleasure! That's what I'm here for - helping you become a ticket fee detective! 🕵️‍♀️ What else can I help you discover?",
        "Absolutely! I get excited every time I can help someone understand their ticket fees better! 💫 Any other ticket mysteries you want me to solve?"
      ];
      const randomResponse = responses[Math.floor(Math.random() * responses.length)];
      
      return {
        response: randomResponse,
        type: 'acknowledgment',
        timestamp: new Date().toISOString(),
        question: userQuestion,
        context: {
          eventsAnalyzed: eventCount,
          averageFee: averageFeePercentage?.toFixed(1) || 'N/A'
        }
      };
    }
    
    // Handle greetings with more enthusiasm
    if (this.isGreeting(question)) {
      const greetingResponses = [
        `Hey there! 👋 I'm Tru, your ticket fee detective! I see you've tracked ${eventCount} events so far - that's awesome! What would you like to know about your ticket purchases?`,
        `Hi! 🎉 So excited to help you save money on tickets! With ${eventCount} events in your history, we've got some great data to work with. What's on your mind?`,
        `Hello! 🎯 I'm Tru and I LOVE helping people understand ticket fees! You've tracked ${eventCount} events - let's dive into your savings opportunities!`
      ];
      const randomGreeting = greetingResponses[Math.floor(Math.random() * greetingResponses.length)];
      
      return {
        response: randomGreeting,
        type: 'greeting',
        timestamp: new Date().toISOString(),
        question: userQuestion,
        context: {
          eventsAnalyzed: eventCount,
          averageFee: averageFeePercentage?.toFixed(1) || 'N/A'
        }
      };
    }
    
    // Build more detailed and engaging responses based on their data
    let response = "Hey! I'm so excited to help you with your ticket questions! 🎫 ";
    
    // Provide context about their data
    if (eventCount > 0) {
      response += `Looking at your ${eventCount} tracked events, you've discovered $${totalFeesRevealed.toFixed(2)} in hidden fees! `;
      
      if (averageFeePercentage) {
        const avgFee = averageFeePercentage.toFixed(1);
        response += `Your average fee rate is ${avgFee}% - `;
        
        if (averageFeePercentage < 15) {
          response += "that's actually really good! You're doing great at finding low-fee options! 🎉 ";
        } else if (averageFeePercentage < 22) {
          response += "that's pretty typical for event tickets, but I bet we can help you do even better! 💪 ";
        } else {
          response += "that's on the higher side, but don't worry - I have some strategies to help you save more! 🎯 ";
        }
      }
    } else {
      response += "I can't wait to help you start tracking and saving on ticket fees! Once you track some events, I'll have amazing insights for you! 🚀 ";
    }
    
    // Provide specific responses based on question content
    if (question.includes('fee') && (question.includes('high') || question.includes('pattern') || question.includes('why'))) {
      if (eventCount > 2) {
        // Get some specific platform insights
        const platforms = [...new Set(userEvents?.map(e => e.source_platform) || [])];
        const platformCount = platforms.length;
        
        response += `\n\nFrom your ticket history, I can see you've used ${platformCount} different platform${platformCount > 1 ? 's' : ''}: ${platforms.join(', ')}. `;
        
        if (averageFeePercentage > 20) {
          response += "The higher fees you're seeing are pretty common, especially for popular events. Here's what I'd suggest: try comparing prices across platforms before buying, and consider SeatGeek - they often have lower fees! 💡";
        } else {
          response += "Your fee rates are actually pretty reasonable! You're already making smart choices! 🌟";
        }
      } else {
        response += "Once you track a few more events, I'll be able to give you detailed patterns and personalized recommendations! Keep using TruFare on your ticket purchases! 📈";
      }
    } 
    else if (question.includes('platform') || question.includes('site') || question.includes('recommend')) {
      if (eventCount > 0) {
        const platforms = userEvents?.map(e => e.source_platform) || [];
        const platformCounts = {};
        platforms.forEach(p => platformCounts[p] = (platformCounts[p] || 0) + 1);
        const mostUsed = Object.entries(platformCounts).sort(([,a], [,b]) => b - a)[0];
        
        if (mostUsed) {
          response += `\n\nI notice you've used ${mostUsed[0]} the most (${mostUsed[1]} time${mostUsed[1] > 1 ? 's' : ''})! `;
        }
        
        response += "Based on general patterns, here's my platform advice: SeatGeek often has the lowest fees, Ticketmaster has exclusive access to many events but higher fees, and StubHub is great for resale tickets. Always compare before you buy! 🎯";
      } else {
        response += "I'd love to give you personalized platform recommendations! Start tracking some events and I'll analyze which platforms work best for your ticket buying style! 🔍";
      }
    }
    else if (question.includes('save') || question.includes('money') || question.includes('tip')) {
      response += `\n\n💰 Here are my favorite money-saving tips:\n`;
      response += `• Compare platforms - fees can vary by 5-10%!\n`;
      response += `• Avoid peak buying times (right when tickets go on sale)\n`;
      response += `• Consider slightly less popular sections for better deals\n`;
      response += `• Set up price alerts if the platform offers them\n`;
      
      if (eventCount > 0) {
        response += `\nBased on your ${eventCount} tracked events, you're already on the right track! Keep using TruFare to spot fee patterns! 📊`;
      }
    }
    else if (question.includes('good deal') || question.includes('worth it') || question.includes('expensive')) {
      if (eventCount > 0 && averageFeePercentage) {
        const avgFee = averageFeePercentage.toFixed(1);
        response += `\n\nGreat question! Looking at your history, your average fee is ${avgFee}%. Generally, anything under 15% is a great deal, 15-25% is typical, and over 25% is getting pricey. `;
        
        // Find their best and worst deals
        const eventsWithFees = userEvents?.filter(e => e.base_price && e.total_price) || [];
        if (eventsWithFees.length > 0) {
          const feePercentages = eventsWithFees.map(e => ((e.total_price - e.base_price) / e.base_price) * 100);
          const bestFee = Math.min(...feePercentages);
          const worstFee = Math.max(...feePercentages);
          
          response += `Your best deal was ${bestFee.toFixed(1)}% fees and your highest was ${worstFee.toFixed(1)}% - quite a range! 📈`;
        }
      } else {
        response += "\n\nI'd love to help you evaluate deals! Track a few more events and I'll be able to tell you exactly what constitutes a good deal based on your buying patterns! 🎯";
      }
    }
    else {
      // General helpful response
      response += `\n\nI'm here to help with any questions about ticket fees, platform comparisons, or savings strategies! `;
      
      if (eventCount > 0) {
        response += `With your ${eventCount} tracked events, we have great data to work with. `;
      }
      
      response += `Feel free to ask me things like:\n• "Why are my fees so high?"\n• "Which platform should I use?"\n• "How can I save more money?"\n• "Is this a good deal?"\n\nI love diving into the details! 🤓✨`;
    }
    
    return {
      response: response,
      type: 'enhanced_fallback',
      timestamp: new Date().toISOString(),
      question: userQuestion,
      context: {
        eventsAnalyzed: eventCount,
        averageFee: averageFeePercentage?.toFixed(1) || 'N/A',
        totalFeesRevealed: totalFeesRevealed.toFixed(2)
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