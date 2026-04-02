local nk = require("nakama")

local M = {}

function M.find_match(context, payload)
    nk.logger_info("Finding match for player: " .. context.user_id)
    
    local minPlayers = 2
    local maxPlayers = 2
    local query = "*"
    local stringProperties = {}
    local numericProperties = {}
    local countMultiple = 1
    
    local matchmakerTicket = nk.matchmaker_add(
        context.user_id,
        context.session_id,
        query,
        minPlayers,
        maxPlayers,
        stringProperties,
        numericProperties,
        countMultiple
    )
    
    nk.logger_info("Matchmaker ticket created: " .. matchmakerTicket)
    
    return nk.json_encode({
        ticket = matchmakerTicket,
        message = "Searching for opponent..."
    })
end

function M.cancel_matchmaking(context, payload)
    local decoded = nk.json_decode(payload)
    local ticket = decoded.ticket
    
    nk.logger_info("Cancelling matchmaking for ticket: " .. ticket)
    
    nk.matchmaker_remove(context.user_id, ticket)
    
    return nk.json_encode({
        success = true,
        message = "Matchmaking cancelled"
    })
end

function M.get_leaderboard(context, payload)
    nk.logger_info("Fetching leaderboard data")
    
    local entries = {}
    local cursor = nil
    local limit = 100
    local ownerIds = {}
    local expiry = nil
    local overrideExpiry = nil
    
    local leaderboard = nk.leaderboard_records_list("global_wins", ownerIds, limit, cursor, overrideExpiry)
    
    if leaderboard and leaderboard.records then
        for _, record in ipairs(leaderboard.records) do
            table.insert(entries, {
                rank = record.rank,
                userId = record.owner_id,
                username = record.username,
                score = record.score,
                wins = record.metadata and record.metadata.wins or 0,
                losses = record.metadata and record.metadata.losses or 0,
                draws = record.metadata and record.metadata.draws or 0
            })
        end
    end
    
    if context.user_id then
        local userStats = nk.storage_read({
            {
                collection = "player_stats",
                key = "stats",
                user_id = context.user_id
            }
        })
        
        if #userStats > 0 and userStats[1].value then
            local stats = userStats[1].value
            
            local userEntry = {
                userId = context.user_id,
                username = context.username or "You",
                wins = stats.wins or 0,
                losses = stats.losses or 0,
                draws = stats.draws or 0,
                games = stats.games or 0,
                isCurrentUser = true
            }
            
            return nk.json_encode({
                leaderboard = entries,
                userStats = userEntry,
                totalPlayers = #entries
            })
        end
    end
    
    return nk.json_encode({
        leaderboard = entries,
        totalPlayers = #entries
    })
end

function M.get_player_stats(context, payload)
    local decoded = nk.json_decode(payload)
    local userId = decoded.userId or context.user_id
    
    nk.logger_info("Fetching player stats for: " .. userId)
    
    local userStats = nk.storage_read({
        {
            collection = "player_stats",
            key = "stats",
            user_id = userId
        }
    })
    
    local stats = {wins = 0, losses = 0, draws = 0, games = 0}
    
    if #userStats > 0 and userStats[1].value then
        stats = userStats[1].value
    end
    
    return nk.json_encode(stats)
end

function M.create_private_match(context, payload)
    nk.logger_info("Creating private match for user: " .. context.user_id)
    
    local moduleName = "tictactoe_match"
    local matchId = nk.match_create(moduleName, {})
    
    nk.logger_info("Private match created with ID: " .. matchId)
    
    return nk.json_encode({
        matchId = matchId,
        message = "Private match created successfully"
    })
end

function M.join_match_by_id(context, payload)
    local decoded = nk.json_decode(payload)
    local matchId = decoded.matchId
    
    nk.logger_info("Player " .. context.user_id .. " joining match: " .. matchId)
    
    return nk.json_encode({
        matchId = matchId,
        success = true
    })
end

nk.register_rpc(M.find_match, "find_match")
nk.register_rpc(M.cancel_matchmaking, "cancel_matchmaking")
nk.register_rpc(M.get_leaderboard, "get_leaderboard")
nk.register_rpc(M.get_player_stats, "get_player_stats")
nk.register_rpc(M.create_private_match, "create_private_match")
nk.register_rpc(M.join_match_by_id, "join_match_by_id")

return M
