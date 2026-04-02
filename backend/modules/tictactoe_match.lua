local M = {}

local nk = require("nakama")

local OP_CODE_MOVE = 1
local OP_CODE_GAME_START = 2
local OP_CODE_GAME_END = 3
local OP_CODE_TURN = 4
local OP_CODE_REMATCH = 5

local TICK_RATE = 10
local PRESENCE_TIMEOUT = 30

local function getInitialState()
    return {
        board = {0, 0, 0, 0, 0, 0, 0, 0, 0},
        currentTurn = 0,
        players = {},
        winner = nil,
        gameOver = false,
        draw = false,
        moveCount = 0,
        gameStarted = false,
        turnTimer = 0,
        turnTimeout = 30
    }
end

local function checkWinner(board)
    local winPatterns = {
        {1, 2, 3}, {4, 5, 6}, {7, 8, 9},
        {1, 4, 7}, {2, 5, 8}, {3, 6, 9},
        {1, 5, 9}, {3, 5, 7}
    }
    
    for _, pattern in ipairs(winPatterns) do
        local a, b, c = pattern[1], pattern[2], pattern[3]
        if board[a] ~= 0 and board[a] == board[b] and board[b] == board[c] then
            return board[a]
        end
    end
    
    return nil
end

local function isBoardFull(board)
    for i = 1, 9 do
        if board[i] == 0 then
            return false
        end
    end
    return true
end

function M.match_init(context, setupstate)
    local gamestate = getInitialState()
    local tickrate = TICK_RATE
    local label = setupstate.label or "tictactoe"
    
    return gamestate, tickrate, label
end

function M.match_join_attempt(context, dispatcher, tick, state, presence, metadata)
    nk.logger_info(string.format("Player %s attempting to join match", presence.user_id))
    
    if state.gameStarted then
        nk.logger_info("Game already started, rejecting join attempt")
        return state, false, "Game already in progress"
    end
    
    local playerCount = 0
    for _ in pairs(state.players) do playerCount = playerCount + 1 end
    
    if playerCount >= 2 then
        nk.logger_info("Match is full, rejecting join attempt")
        return state, false, "Match is full"
    end
    
    return state, true, ""
end

function M.match_join(context, dispatcher, tick, state, presences)
    nk.logger_info(string.format("Players joining match: %d new presences", #presences))
    
    for _, presence in ipairs(presences) do
        local playerCount = 0
        for _ in pairs(state.players) do playerCount = playerCount + 1 end
        
        if playerCount < 2 then
            local playerIndex = playerCount + 1
            state.players[presence.user_id] = {
                index = playerIndex,
                symbol = playerIndex == 1 and "X" or "O",
                presence = presence,
                display_name = presence.username
            }
            nk.logger_info(string.format("Player %s assigned symbol %s", presence.user_id, state.players[presence.user_id].symbol))
        end
    end
    
    local playerCount = 0
    for _ in pairs(state.players) do playerCount = playerCount + 1 end
    
    if playerCount == 2 and not state.gameStarted then
        state.gameStarted = true
        state.currentTurn = 1
        state.turnTimer = tick + (state.turnTimeout * TICK_RATE)
        
        nk.logger_info("Starting game with 2 players")
        
        for userId, playerData in pairs(state.players) do
            local startMessage = {
                opCode = OP_CODE_GAME_START,
                data = {
                    yourSymbol = playerData.symbol,
                    yourIndex = playerData.index,
                    currentTurn = "X",
                    opponent = nil
                }
            }
            
            for oppId, oppData in pairs(state.players) do
                if oppId ~= userId then
                    startMessage.data.opponent = {
                        userId = oppId,
                        displayName = oppData.display_name,
                        symbol = oppData.symbol
                    }
                end
            end
            
            dispatcher.broadcast_message(OP_CODE_GAME_START, nk.json_encode(startMessage.data))
        end
        
        dispatcher.broadcast_message(OP_CODE_TURN, nk.json_encode({
            currentTurn = "X",
            turnTimeRemaining = state.turnTimeout
        }))
    end
    
    return state
end

function M.match_leave(context, dispatcher, tick, state, presences)
    nk.logger_info(string.format("Players leaving match: %d presences", #presences))
    
    for _, presence in ipairs(presences) do
        if state.players[presence.user_id] then
            state.players[presence.user_id] = nil
            nk.logger_info(string.format("Player %s left the match", presence.user_id))
        end
    end
    
    if state.gameStarted and not state.gameOver then
        state.gameOver = true
        
        dispatcher.broadcast_message(OP_CODE_GAME_END, nk.json_encode({
            winner = nil,
            draw = false,
            reason = "opponent_left",
            message = "Opponent has left the game"
        }))
    end
    
    return state
end

function M.match_loop(context, dispatcher, tick, state, messages)
    if not state.gameStarted or state.gameOver then
        return state
    end
    
    for _, message in ipairs(messages) do
        if message.op_code == OP_CODE_MOVE then
            local decoded = nk.json_decode(message.data)
            local position = decoded.position
            local userId = message.sender.user_id
            local player = state.players[userId]
            
            nk.logger_info(string.format("Move received from %s at position %d", userId, position))
            
            if not player then
                nk.logger_warn(string.format("Unknown player %s attempted move", userId))
                goto continue
            end
            
            if state.currentTurn ~= player.index then
                nk.logger_warn(string.format("Player %s attempted move out of turn", userId))
                dispatcher.send_message(message.sender.session_id, OP_CODE_MOVE, nk.json_encode({
                    error = "Not your turn",
                    valid = false
                }))
                goto continue
            end
            
            if position < 1 or position > 9 then
                nk.logger_warn(string.format("Invalid position %d from player %s", position, userId))
                dispatcher.send_message(message.sender.session_id, OP_CODE_MOVE, nk.json_encode({
                    error = "Invalid position",
                    valid = false
                }))
                goto continue
            end
            
            if state.board[position] ~= 0 then
                nk.logger_warn(string.format("Position %d already occupied", position))
                dispatcher.send_message(message.sender.session_id, OP_CODE_MOVE, nk.json_encode({
                    error = "Position already occupied",
                    valid = false
                }))
                goto continue
            end
            
            state.board[position] = player.index
            state.moveCount = state.moveCount + 1
            
            nk.logger_info(string.format("Valid move by %s at position %d", userId, position))
            
            dispatcher.broadcast_message(OP_CODE_MOVE, nk.json_encode({
                position = position,
                symbol = player.symbol,
                playerIndex = player.index,
                valid = true
            }))
            
            local winner = checkWinner(state.board)
            
            if winner then
                state.gameOver = true
                state.winner = winner
                
                nk.logger_info(string.format("Game over! Winner: Player %d", winner))
                
                dispatcher.broadcast_message(OP_CODE_GAME_END, nk.json_encode({
                    winner = winner,
                    winnerSymbol = winner == 1 and "X" or "O",
                    draw = false,
                    reason = "win",
                    finalBoard = state.board
                }))
                
                M.updatePlayerStats(context, state, winner)
                return state
            end
            
            if isBoardFull(state.board) then
                state.gameOver = true
                state.draw = true
                
                nk.logger_info("Game over! It's a draw")
                
                dispatcher.broadcast_message(OP_CODE_GAME_END, nk.json_encode({
                    winner = nil,
                    draw = true,
                    reason = "draw",
                    finalBoard = state.board
                }))
                
                M.updatePlayerStats(context, state, nil)
                return state
            end
            
            state.currentTurn = state.currentTurn == 1 and 2 or 1
            state.turnTimer = tick + (state.turnTimeout * TICK_RATE)
            
            dispatcher.broadcast_message(OP_CODE_TURN, nk.json_encode({
                currentTurn = state.currentTurn == 1 and "X" or "O",
                playerIndex = state.currentTurn,
                turnTimeRemaining = state.turnTimeout
            }))
        end
        
        ::continue::
    end
    
    if tick >= state.turnTimer and not state.gameOver then
        nk.logger_info("Turn timeout reached")
        
        state.gameOver = true
        local winner = state.currentTurn == 1 and 2 or 1
        state.winner = winner
        
        dispatcher.broadcast_message(OP_CODE_GAME_END, nk.json_encode({
            winner = winner,
            winnerSymbol = winner == 1 and "X" or "O",
            draw = false,
            reason = "timeout",
            message = "Opponent timed out"
        }))
        
        M.updatePlayerStats(context, state, winner)
    end
    
    return state
end

function M.updatePlayerStats(context, state, winner)
    for userId, playerData in pairs(state.players) do
        local isWinner = (winner == playerData.index)
        local isDraw = (winner == nil)
        
        local objectId = {
            collection = "player_stats",
            key = "stats",
            user_id = userId
        }
        
        local existing = nk.storage_read({objectId})
        local stats = {wins = 0, losses = 0, draws = 0, games = 0}
        
        if #existing > 0 and existing[1].value then
            stats = existing[1].value
        end
        
        stats.games = stats.games + 1
        if isWinner then
            stats.wins = stats.wins + 1
        elseif isDraw then
            stats.draws = stats.draws + 1
        else
            stats.losses = stats.losses + 1
        end
        
        nk.storage_write({
            {
                collection = "player_stats",
                key = "stats",
                user_id = userId,
                value = stats,
                permission_read = 1,
                permission_write = 0
            }
        })
        
        nk.logger_info(string.format("Updated stats for %s: %d wins, %d losses, %d draws", 
            userId, stats.wins, stats.losses, stats.draws))
    end
end

function M.match_terminate(context, dispatcher, tick, state, graceSeconds)
    nk.logger_info("Match terminating")
    return state
end

function M.match_signal(context, dispatcher, tick, state, data)
    nk.logger_info(string.format("Match signal received: %s", data))
    return state, data
end

return M
