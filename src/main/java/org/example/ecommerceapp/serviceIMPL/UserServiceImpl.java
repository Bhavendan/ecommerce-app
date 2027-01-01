package org.example.ecommerceapp.serviceIMPL;

import org.example.ecommerceapp.dto.LoginRequest;
import org.example.ecommerceapp.dto.UserDto;
import org.example.ecommerceapp.entity.User;
import org.example.ecommerceapp.exception.BadRequestException;
import org.example.ecommerceapp.exception.ConflictException;
import org.example.ecommerceapp.exception.ResourceNotFoundException;
import org.example.ecommerceapp.repository.OrderRepository;
import org.example.ecommerceapp.repository.UserRepository;
import org.example.ecommerceapp.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
public class UserServiceImpl implements UserService {

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "name", "email", "role");

    private final UserRepository repo;
    private final OrderRepository orderRepo;
    private final PasswordEncoder encoder;
    private final AuthenticationManager authenticationManager;
    private final JWTService jwtService;

    public UserServiceImpl(
            UserRepository repo,
            PasswordEncoder encoder,
            AuthenticationManager authenticationManager,
            JWTService jwtService) {
        this(repo, null, encoder, authenticationManager, jwtService);
    }

    @Autowired
    public UserServiceImpl(
            UserRepository repo,
            OrderRepository orderRepo,
            PasswordEncoder encoder,
            AuthenticationManager authenticationManager,
            JWTService jwtService) {
        this.repo = repo;
        this.orderRepo = orderRepo;
        this.encoder = encoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @Override
    @Transactional
    public UserDto createUser(UserDto dto) {
        String normalizedEmail = dto.getEmail() == null ? null : dto.getEmail().trim();
        if (normalizedEmail != null && repo.existsByEmail(normalizedEmail)) {
            throw new ConflictException("Email is already registered");
        }

        User user = dtoToEntity(dto);
        user.setEmail(normalizedEmail);
        user.setPassword(encoder.encode(user.getPassword()));
        // Always enforce USER role for public registration; ignore any client-supplied role
        user.setRole("USER");

        User saved = repo.save(user);
        return entityToDto(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public UserDto getUserById(Long id) {
        User user = repo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return entityToDto(user);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserDto> getAllUsers(int page, int size, String sortBy, String direction) {
        if (sortBy == null || !ALLOWED_SORT_FIELDS.contains(sortBy)) {
            throw new BadRequestException(
                    "Invalid sort field: " + sortBy + ". Allowed fields: id, name, email, role"
            );
        }
        Sort.Direction sortDirection = parseSortDirection(direction);
        Pageable pageable = PageRequest.of(page, size, Sort.by(sortDirection, sortBy));
        return repo.findAll(pageable).map(this::entityToDto);
    }

    @Override
    @Transactional
    public UserDto updateUser(Long id, UserDto dto) {
        User user = repo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        String normalizedEmail = dto.getEmail() == null ? null : dto.getEmail().trim();
        if (normalizedEmail != null
                && !normalizedEmail.equalsIgnoreCase(user.getEmail())
                && repo.existsByEmail(normalizedEmail)) {
            throw new ConflictException("Email is already registered");
        }

        user.setName(dto.getName());
        user.setEmail(normalizedEmail);

        // Update password only if a new password is provided
        if (dto.getPassword() != null && !dto.getPassword().isBlank()) {
            user.setPassword(encoder.encode(dto.getPassword()));
        }

        // Role changes are allowed through the ADMIN management API
        user.setRole(dto.getRole());

        User updated = repo.save(user);
        return entityToDto(updated);
    }

    @Override
    @Transactional
    public void deleteUser(Long id) {
        User user = repo.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (orderRepo != null && orderRepo.existsByUserId(id)) {
            throw new ConflictException(
                    "Cannot delete user with existing orders"
            );
        }

        repo.delete(user);
    }

    private Sort.Direction parseSortDirection(String direction) {
        if (direction == null || direction.isBlank()) {
            return Sort.Direction.ASC;
        }
        if ("asc".equalsIgnoreCase(direction)) {
            return Sort.Direction.ASC;
        }
        if ("desc".equalsIgnoreCase(direction)) {
            return Sort.Direction.DESC;
        }
        throw new BadRequestException("Invalid sort direction. Allowed values: asc, desc");
    }

    private UserDto entityToDto(User user) {
        return new UserDto(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }

    private User dtoToEntity(UserDto dto) {
        User user = new User();
        user.setName(dto.getName());
        user.setEmail(dto.getEmail());
        user.setPassword(dto.getPassword());
        return user;
    }

    @Override
    public String verifyUser(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
        );

        User user = repo.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        return jwtService.generateToken(user.getEmail(), user.getRole());
    }
}
